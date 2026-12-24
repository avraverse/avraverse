import { type ItemDetails, type PantryItem, PantryError } from "../domain";
import { bestEffort } from "./best-effort";
import type {
  LowStockNotifier,
  NewItem,
  PantryItemRepository,
  PriceHistory,
  StockHistory,
} from "./ports";

/** Adds an item, and starts its price history when it has a price. */
export const addItem = async (
  ports: { items: PantryItemRepository; prices: PriceHistory },
  familyGroupId: string,
  item: NewItem,
): Promise<void> => {
  const id = await ports.items.add(familyGroupId, item);
  if (id !== undefined && item.price > 0) await bestEffort(ports.prices.record(id, item.price));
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
    await bestEffort(ports.prices.record(itemId, details.price));
  }
};

const existingItem = async (
  items: PantryItemRepository,
  familyGroupId: string,
  itemId: string,
): Promise<PantryItem> => {
  const item = await items.find(familyGroupId, itemId);
  if (!item) throw new PantryError("item-not-found");
  return item;
};

/** Uses up one unit, and warns the family when the item gets low. */
export const consumeItem = async (
  ports: { items: PantryItemRepository; history: StockHistory; notifier: LowStockNotifier },
  familyGroupId: string,
  itemId: string,
): Promise<void> => {
  const item = (await existingItem(ports.items, familyGroupId, itemId)).consumeOne();
  await ports.items.updateStock(familyGroupId, itemId, item.stock);
  await bestEffort(ports.history.recordConsumption(itemId, 1));
  if (item.isLowStock) ports.notifier.notify(item);
};

/** Puts one more unit in the pantry. */
export const restockItem = async (
  ports: { items: PantryItemRepository; history: StockHistory },
  familyGroupId: string,
  itemId: string,
): Promise<void> => {
  const item = (await existingItem(ports.items, familyGroupId, itemId)).restock(1);
  await ports.items.updateStock(familyGroupId, itemId, item.stock);
  await bestEffort(ports.history.recordRestock(itemId, 1));
};
