import { type ItemDetails, isLowStock } from "../domain";
import { bestEffort } from "./best-effort";
import type { LowStockNotifier, NewItem, PantryItemRepository, PriceHistory, StockLevel } from "./ports";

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

/** Warns the family about those that are low, after something used them. */
export const warnAboutLowStock = (
  notifier: LowStockNotifier,
  items: readonly StockLevel[],
): void => {
  for (const item of items.filter(isLowStock)) notifier.notify(item);
};

/** Uses up `quantity` of stock (packs; 3 eggs of 24 is 0.125), warns when low. */
export const consumeItem = async (
  ports: { items: PantryItemRepository; notifier: LowStockNotifier },
  itemId: string,
  quantity = 1,
): Promise<void> => {
  if (!(quantity > 0 && Number.isFinite(quantity))) throw new Error("quantity-not-positive");
  warnAboutLowStock(ports.notifier, [await ports.items.changeStock(itemId, -quantity)]);
};

/** Puts `quantity` of stock back (undo of a consume passes the same amount). */
export const restockItem = async (
  items: PantryItemRepository,
  itemId: string,
  quantity = 1,
): Promise<void> => {
  if (!(quantity > 0 && Number.isFinite(quantity))) throw new Error("quantity-not-positive");
  await items.changeStock(itemId, quantity);
};
