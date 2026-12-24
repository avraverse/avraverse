import type { Consumption } from "./consumption";
import type { PantryItem } from "./pantry-item";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The list buys enough for this many days. */
const DAYS_TO_COVER = 30;

export interface SuggestedPurchase {
  readonly item: PantryItem;
  readonly quantity: number;
  readonly estimatedPrice: number;
}

/** Average per day since the first consumption, counting at least one day. */
const dailyUse = (consumptions: readonly Consumption[], now: Date): number => {
  if (consumptions.length === 0) return 0;
  const first = Math.min(...consumptions.map(({ date }) => new Date(date).getTime()));
  const days = Math.max(1, Math.ceil(Math.abs(now.getTime() - first) / DAY_MS));
  return consumptions.reduce((sum, { quantity }) => sum + quantity, 0) / days;
};

const quantityToBuy = (item: PantryItem, perDay: number): number => {
  if (perDay > 0) return Math.max(0, Math.ceil(perDay * DAYS_TO_COVER) - item.stock);
  // With no history, go up to twice the minimum once the stock reaches it.
  if (item.minStock > 0 && item.stock <= item.minStock) return item.minStock * 2 - item.stock;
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
      const quantity = quantityToBuy(item, dailyUse(byItem.get(item.id) ?? [], now));
      return { item, quantity, estimatedPrice: quantity * item.price };
    })
    .filter(({ quantity }) => quantity > 0);
};
