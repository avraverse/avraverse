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

/** The purchase is gone, but an item that was bought in it could not be removed. */
export class ItemsNotRemovedError extends Error {
  constructor(reason: unknown) {
    super(reason instanceof Error ? reason.message : String(reason), { cause: reason });
    this.name = "ItemsNotRemovedError";
  }
}

/** Removes a purchase and, when the family asks for it, the items that were bought in it. */
export const removePurchase = async (
  ports: { purchases: PurchaseRepository; items: PantryItemRepository },
  purchaseId: string,
  { withItems }: { withItems: boolean },
): Promise<void> => {
  await ports.purchases.remove(purchaseId);
  if (!withItems) return;
  for (const itemId of await ports.purchases.itemIds(purchaseId)) {
    try {
      await ports.items.archive(itemId);
    } catch (error) {
      throw new ItemsNotRemovedError(error);
    }
  }
};
