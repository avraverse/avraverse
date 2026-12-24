import {
  type BudgetSummary,
  calendarDate,
  checkEditable,
  type ManualExpense,
  PantryError,
  type Purchase,
  summarizeBudget,
} from "../domain";
import type { BudgetRepository, PantryItemRepository, PurchaseRepository } from "./ports";
import { StorageError } from "./storage-error";

/** How the budget of today is going, or undefined when no budget covers today. */
export const getBudgetSummary = async (
  ports: { budgets: BudgetRepository; purchases: PurchaseRepository },
  familyGroupId: string,
  now: Date,
): Promise<BudgetSummary | undefined> => {
  const budget = await ports.budgets.activeOn(familyGroupId, calendarDate(now));
  if (!budget) return undefined;
  const { startDate, endDate } = budget;
  return summarizeBudget(
    budget,
    await ports.purchases.listBetween(familyGroupId, startDate, endDate),
  );
};

/** The purchases in the period of one of the family's budgets. */
export const getBudgetPurchases = async (
  ports: { budgets: BudgetRepository; purchases: PurchaseRepository },
  familyGroupId: string,
  budgetId: string,
): Promise<Purchase[]> => {
  const budget = await ports.budgets.find(familyGroupId, budgetId);
  if (!budget) throw new PantryError("budget-not-found");
  return ports.purchases.listBetween(familyGroupId, budget.startDate, budget.endDate);
};

export const editManualExpense = async (
  purchases: PurchaseRepository,
  familyGroupId: string,
  purchaseId: string,
  expense: ManualExpense,
): Promise<void> => {
  const purchase = await purchases.find(familyGroupId, purchaseId);
  if (!purchase) throw new PantryError("purchase-not-found");
  checkEditable(purchase);
  await purchases.updateManual(familyGroupId, purchaseId, expense);
};

/** The purchase is gone, but the stock of some items still counts what was bought in it. */
export class StockNotTakenOutError extends Error {
  constructor(
    readonly itemNames: readonly string[],
    cause: unknown,
  ) {
    super(`The stock did not change for: ${itemNames.join(", ")}`, { cause });
    this.name = "StockNotTakenOutError";
  }
}

/**
 * Removes a purchase and, when the family asks for it, takes what was bought in it out of the
 * stock. The items stay in the pantry, because the family may have had them before.
 */
export const removePurchase = async (
  ports: { purchases: PurchaseRepository; items: PantryItemRepository },
  familyGroupId: string,
  purchaseId: string,
  { takeOutStock }: { takeOutStock: boolean },
): Promise<void> => {
  if (!takeOutStock) return ports.purchases.remove(purchaseId);

  // Reads everything first, so that a failed read changes nothing.
  const bought = new Map<string, number>();
  for (const { itemId, quantity } of await ports.purchases.lines(purchaseId)) {
    if (itemId !== null) bought.set(itemId, (bought.get(itemId) ?? 0) + quantity);
  }
  const items = bought.size > 0 ? await ports.items.list(familyGroupId) : [];

  // The purchase goes before the stock: trying again can never take the stock out twice.
  await ports.purchases.remove(purchaseId);

  const failed: string[] = [];
  let cause: unknown;
  for (const item of items) {
    const quantity = bought.get(item.id);
    if (quantity === undefined) continue;
    try {
      await ports.items.updateStock(familyGroupId, item.id, item.takeOut(quantity).stock);
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
      failed.push(item.name);
      cause = error;
    }
  }
  if (failed.length > 0) throw new StockNotTakenOutError(failed, cause);
};
