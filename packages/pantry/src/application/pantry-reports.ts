import {
  type Category,
  consumptionByCategory,
  mostConsumed,
  type SuggestedPurchase,
  suggestShoppingList,
} from "../domain";
import type { PantryItemRepository, StockHistory } from "./ports";

const daysBefore = (now: Date, days: number): Date => {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  return date;
};

/** What to buy, from the stock and the last 30 days of consumption. */
export const getShoppingList = async (
  ports: { items: PantryItemRepository; history: StockHistory },
  familyGroupId: string,
  now: Date,
): Promise<SuggestedPurchase[]> => {
  const items = await ports.items.list(familyGroupId);
  const ids = items.map(({ id }) => id);
  return suggestShoppingList(items, await ports.history.consumptions(ids, daysBefore(now, 30)), now);
};

export interface PantryStats {
  readonly itemCount: number;
  readonly lowStockCount: number;
  readonly consumptionsThisMonth: number;
  readonly mostConsumed: readonly { name: string; total: number }[];
  readonly byCategory: readonly { category: Category; total: number }[];
}

export const getPantryStats = async (
  ports: { items: PantryItemRepository; history: StockHistory },
  familyGroupId: string,
  now: Date,
): Promise<PantryStats> => {
  const items = await ports.items.list(familyGroupId);
  const [consumptionsThisMonth, consumptions] = await Promise.all([
    ports.history.countConsumptions(familyGroupId, new Date(now.getFullYear(), now.getMonth(), 1)),
    ports.history.consumptions(items.map(({ id }) => id)),
  ]);
  return {
    itemCount: items.length,
    lowStockCount: items.filter((item) => item.isLowStock).length,
    consumptionsThisMonth,
    mostConsumed: mostConsumed(items, consumptions),
    byCategory: consumptionByCategory(items, consumptions),
  };
};
