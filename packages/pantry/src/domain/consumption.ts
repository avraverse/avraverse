import { type Category, DEFAULT_CATEGORY } from "./category";

/** One time that something was used up. Restocking is not consumption. */
export interface Consumption {
  readonly itemId: string;
  readonly quantity: number;
  /** ISO date and time. */
  readonly date: string;
}

type ConsumedItem = { readonly id: string; readonly name: string; readonly category: Category };

const totalsBy = <K>(
  consumptions: readonly Consumption[],
  keyOf: (consumption: Consumption) => K,
): [K, number][] => {
  const totals = new Map<K, number>();
  for (const consumption of consumptions) {
    const key = keyOf(consumption);
    totals.set(key, (totals.get(key) ?? 0) + consumption.quantity);
  }
  return [...totals].sort(([, a], [, b]) => b - a);
};

/** The most consumed items, the first one the most. */
export const mostConsumed = (
  items: readonly ConsumedItem[],
  consumptions: readonly Consumption[],
  limit = 5,
): { name: string; total: number }[] => {
  const names = new Map(items.map((item) => [item.id, item.name]));
  return totalsBy(consumptions, ({ itemId }) => itemId)
    .slice(0, limit)
    .map(([id, total]) => ({ name: names.get(id) ?? id, total }));
};

/** How much was consumed in each category, the first one the most. */
export const consumptionByCategory = (
  items: readonly ConsumedItem[],
  consumptions: readonly Consumption[],
): { category: Category; total: number }[] => {
  const categories = new Map(items.map((item) => [item.id, item.category]));
  return totalsBy(consumptions, ({ itemId }) => categories.get(itemId) ?? DEFAULT_CATEGORY).map(
    ([category, total]) => ({ category, total }),
  );
};
