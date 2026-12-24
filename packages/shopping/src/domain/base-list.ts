import type { NewShoppingItem } from "./shopping-item";

/** Bought in at least this many of the last `MONTHS`, counting the current one. */
const MONTHS_BOUGHT = 3;
const MONTHS = 4;

/** One time that a product came into the pantry. */
export interface Restock {
  readonly pantryItemId: string;
  readonly quantity: number;
  /** ISO date and time. */
  readonly date: string;
}

export interface SuggestedBaseItem {
  readonly pantryItemId: string;
  /** What the family buys in a usual month. */
  readonly quantity: number;
}

/** A product the family wants to have every month, with what is left of it at home. */
export interface BaseListItem {
  readonly pantryItemId: string;
  readonly name: string;
  readonly category: string;
  readonly unit: string | null;
  readonly quantity: number;
  readonly stock: number;
}

/** The first moment that counts for a suggestion, in UTC. */
export const baseListSince = (now: Date): Date =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1));

/** What the family buys almost every month and is not on the base list yet. */
export const suggestBaseList = (
  restocks: readonly Restock[],
  baseList: readonly Pick<BaseListItem, "pantryItemId">[],
  now: Date,
): SuggestedBaseItem[] => {
  const since = baseListSince(now).getTime();
  const known = new Set(baseList.map(({ pantryItemId }) => pantryItemId));
  const byItem = new Map<string, Map<string, number>>();
  for (const { pantryItemId, quantity, date } of restocks) {
    const time = new Date(date);
    if (known.has(pantryItemId) || time.getTime() < since) continue;
    const month = time.toISOString().slice(0, 7);
    const months = byItem.get(pantryItemId) ?? new Map<string, number>();
    byItem.set(pantryItemId, months.set(month, (months.get(month) ?? 0) + quantity));
  }
  return [...byItem]
    .filter(([, months]) => months.size >= MONTHS_BOUGHT)
    .map(([pantryItemId, months]) => ({
      pantryItemId,
      quantity: Math.ceil([...months.values()].reduce((sum, each) => sum + each, 0) / months.size),
    }));
};

/** What is missing at home to have the whole base list, in whole units. */
export const missingFromBaseList = (baseList: readonly BaseListItem[]): NewShoppingItem[] =>
  baseList
    .map(({ stock, quantity, ...item }) => ({ ...item, quantity: Math.ceil(quantity - stock) }))
    .filter(({ quantity }) => quantity > 0);
