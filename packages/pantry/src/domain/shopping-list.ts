import type { Consumption } from "./consumption";
import type { PantryItem } from "./pantry-item";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The list buys enough for this many days. */
const DAYS_TO_COVER = 30;
/** The history says how fast something goes only after this many days. */
const DAYS_TO_KNOW = 14;

export interface SuggestedPurchase {
  readonly item: PantryItem;
  readonly quantity: number;
  readonly estimatedPrice: number;
}

/**
 * How much goes in `DAYS_TO_COVER` at the speed since the first consumption, or 0 while it is too soon to know: one use on the
 * first day is not one use every day.
 */
const expectedUse = (consumptions: readonly Consumption[], now: Date): number => {
  if (consumptions.length === 0) return 0;
  const first = Math.min(...consumptions.map(({ date }) => new Date(date).getTime()));
  const days = Math.ceil((now.getTime() - first) / DAY_MS);
  if (days < DAYS_TO_KNOW) return 0;
  return (consumptions.reduce((sum, { quantity }) => sum + quantity, 0) * DAYS_TO_COVER) / days;
};

/** Whole units, even when part of one is left at home. */
const quantityToBuy = (item: PantryItem, expected: number): number => {
  if (expected > 0) return Math.max(0, Math.ceil(expected - item.stock));
  // Without enough history, go up to twice the minimum once the stock reaches it.
  if (item.minStock > 0 && item.stock <= item.minStock) {
    return Math.ceil(item.minStock * 2 - item.stock);
  }
  return 0;
};

/** What the family needs to buy, from what is left and how fast it goes. */
export const suggestShoppingList = (
  items: readonly PantryItem[],
  consumptions: readonly Consumption[],
  now: Date,
): SuggestedPurchase[] => {
  const byItem = new Map<string, Consumption[]>();
  for (const consumption of consumptions) {
    byItem.set(consumption.itemId, [...(byItem.get(consumption.itemId) ?? []), consumption]);
  }
  return items
    .map((item) => {
      const quantity = quantityToBuy(item, expectedUse(byItem.get(item.id) ?? [], now));
      return { item, quantity, estimatedPrice: quantity * item.price };
    })
    .filter(({ quantity }) => quantity > 0);
};
