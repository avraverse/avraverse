import { type ItemDetails, isLowStock } from "../domain";
import { bestEffort } from "./best-effort";
import type { LowStockNotifier, NewItem, PantryItemRepository, PriceHistory } from "./ports";

/** Adds an item, and starts its price history when it has a price. */
export const addItem = async (
  ports: { items: PantryItemRepository; prices: PriceHistory },
  familyGroupId: string,
  item: NewItem,
): Promise<void> => {
  const id = await ports.items.add(familyGroupId, item);
  if (item.price > 0) await bestEffort(ports.prices.record(familyGroupId, id, item.price));
};

/** Changes an item, and records its price when it is a new one. */
export const updateItem = async (
  ports: { items: PantryItemRepository; prices: PriceHistory },
  familyGroupId: string,
  itemId: string,
  details: ItemDetails,
): Promise<void> => {
  const before = await ports.items.find(familyGroupId, itemId);
  await ports.items.update(familyGroupId, itemId, details);
  if (before && before.price !== details.price) {
    await bestEffort(ports.prices.record(familyGroupId, itemId, details.price));
  }
};

/** Uses up one unit, and warns the family when the item gets low. */
export const consumeItem = async (
  ports: { items: PantryItemRepository; notifier: LowStockNotifier },
  itemId: string,
): Promise<void> => {
  const item = await ports.items.changeStock(itemId, -1);
  if (isLowStock(item)) ports.notifier.notify(item);
};

/** Puts one more unit in the pantry. */
export const restockItem = async (items: PantryItemRepository, itemId: string): Promise<void> => {
  await items.changeStock(itemId, 1);
};
