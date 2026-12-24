'use server';

import {
  calendarDate,
  DEFAULT_CURRENCY,
  DEFAULT_PURCHASE_TAG,
  editManualExpense,
  getBudgetPurchases,
  getBudgetSummary,
  isCalendarDate,
  manualExpense,
  PantryError,
  planBudget,
  removePurchase,
  StockNotTakenOutError,
} from '@avraverse/pantry';
import { revalidatePath } from 'next/cache';
import { getTranslate } from '@/i18n/server';
import { errorMessage } from '@/lib/pantry/error-message';
import { toBudgetSummary, toTransaction, toTransactionItem } from '@/lib/pantry/screen-data';
import { openFamilyPantry, openPantry, openUserPantry } from '@/lib/pantry/session';
import type { BudgetSummary, ShoppingTransaction, TransactionItem } from '@/lib/types';

// Server actions only read the form, call a use case of `@avraverse/pantry` and answer with a text.

const text = (formData: FormData, field: string): string =>
  (formData.get(field) as string | null)?.trim() ?? '';

/** The budget that covers today, or `{ data: undefined }` when there is none. */
export async function getBudgetSummaryAction(): Promise<{ data?: BudgetSummary; error?: string }> {
  const t = await getTranslate();
  try {
    const { familyGroupId, ports } = await openFamilyPantry();
    const summary = await getBudgetSummary(ports, familyGroupId, new Date());
    return { data: summary && toBudgetSummary(summary) };
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
}

/** Starts a new budget, which replaces the active one. */
export async function createBudgetAction(
  _prevState: unknown,
  formData: FormData,
): Promise<{ error?: string; budgetId?: string }> {
  const t = await getTranslate();
  try {
    const plan = planBudget({
      amount: Number(formData.get('amount')),
      period: text(formData, 'period_type'),
      startDate: text(formData, 'start_date'),
      currency: text(formData, 'currency') || DEFAULT_CURRENCY,
    });
    const { familyGroupId, ports } = await openFamilyPantry();
    const budgetId = await ports.budgets.start(familyGroupId, plan);
    revalidatePath('/budget', 'layout');
    return { budgetId };
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
}

/** The purchases in the period of one budget, the newest first. */
export async function getTransactionsForBudgetAction(
  budgetId: string,
): Promise<{ data?: ShoppingTransaction[]; error?: string }> {
  const t = await getTranslate();
  try {
    const { familyGroupId, ports } = await openFamilyPantry();
    const purchases = await getBudgetPurchases(ports, familyGroupId, budgetId);
    return { data: purchases.map(toTransaction) };
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
}

/** Records an expense with no ticket, which also counts against the budget. */
export async function createManualTransactionAction(
  _prevState: unknown,
  formData: FormData,
): Promise<{ error?: string }> {
  const t = await getTranslate();
  const date = text(formData, 'date');
  try {
    const expense = manualExpense({
      storeName: text(formData, 'description') || 'Gasto manual',
      total: Number(formData.get('amount')),
      date: isCalendarDate(date) ? date : calendarDate(new Date()),
      tag: text(formData, 'tag') || DEFAULT_PURCHASE_TAG,
    });
    const { familyGroupId, ports } = await openFamilyPantry();
    await ports.purchases.addManual(familyGroupId, expense);
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
  revalidatePath('/budget', 'layout');
  return {};
}

/** What was bought in one purchase. Row level security keeps other families' purchases out. */
export async function getTransactionItemsAction(
  transactionId: string,
): Promise<{ data?: TransactionItem[]; error?: string }> {
  const t = await getTranslate();
  try {
    const { ports } = await openUserPantry();
    const lines = await ports.purchases.lines(transactionId);
    return { data: lines.map((line) => toTransactionItem(transactionId, line)) };
  } catch (error) {
    return { error: errorMessage(error, t) };
  }
}

export type SoftDeleteErrorCode = 'transaction_gone' | 'stock_update_failed';

/** Removes a purchase and, with `removeStock`, takes what was bought in it out of the stock. */
export async function softDeleteTransactionAction(
  transactionId: string,
  removeStock: boolean,
): Promise<{ error?: string; code?: SoftDeleteErrorCode }> {
  const t = await getTranslate();
  if (!transactionId || transactionId.trim() === '') {
    return { error: t('El id de la transacción es requerido') };
  }

  try {
    const { familyGroupId, ports } = await openFamilyPantry();
    await removePurchase(ports, familyGroupId, transactionId, { takeOutStock: removeStock });
  } catch (error) {
    if (error instanceof StockNotTakenOutError) {
      return {
        error: t('El gasto se eliminó, pero no se pudo descontar el stock de: {names}', {
          names: error.itemNames.join(', '),
        }),
        code: 'stock_update_failed',
      };
    }
    if (error instanceof PantryError && error.code === 'purchase-not-found') {
      return {
        error: t('Este gasto ya no existe. Refrescá la pantalla.'),
        code: 'transaction_gone',
      };
    }
    return { error: errorMessage(error, t) };
  }

  revalidatePath('/budget', 'layout');
  if (removeStock) {
    // Every screen that shows stock, so that installed apps do not keep an old copy.
    revalidatePath('/dashboard');
    revalidatePath('/');
  }
  return {};
}

export type UpdateTransactionErrorCode =
  | 'transaction_not_found'
  | 'transaction_not_editable'
  | 'validation_failed'
  | 'update_failed';

function updateErrorCode(error: unknown): UpdateTransactionErrorCode {
  if (!(error instanceof PantryError)) return 'update_failed';
  if (error.code === 'purchase-not-found') return 'transaction_not_found';
  if (error.code === 'purchase-not-manual') return 'transaction_not_editable';
  return 'validation_failed';
}

/** Changes an expense that was written by hand. */
export async function updateManualTransactionAction(
  transactionId: string,
  data: {
    store: string | null;
    date: string;
    total: number;
    tag: string;
  },
): Promise<{ ok: true } | { ok: false; code: UpdateTransactionErrorCode; error: string }> {
  const t = await getTranslate();
  try {
    const expense = manualExpense({
      storeName: data.store,
      total: data.total,
      date: data.date ?? '',
      tag: data.tag ?? '',
    });
    const { familyGroupId, ports } = await openFamilyPantry();
    await editManualExpense(ports.purchases, familyGroupId, transactionId, expense);
  } catch (error) {
    return { ok: false, code: updateErrorCode(error), error: errorMessage(error, t) };
  }
  revalidatePath('/budget');
  return { ok: true };
}

/** Hides one product but keeps its history. The database function checks whose it is. */
export async function deleteProductAction(
  productId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const t = await getTranslate();
  try {
    const ports = await openPantry();
    await ports.items.archive(productId);
  } catch (error) {
    return { ok: false, error: errorMessage(error, t) };
  }
  revalidatePath('/dashboard');
  revalidatePath('/');
  return { ok: true };
}
