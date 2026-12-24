import type { BaseListItem, NewShoppingItem, Restock, ShoppingItem } from "../domain";

// Every port is asked on behalf of one family group. It rejects with a `ShoppingError` when a rule
// is broken and with a `StorageError` when the storage fails.

export interface ShoppingListRepository {
  /** What to buy, in the order it was added. A helper gets only the products of their areas. */
  list(familyGroupId: string): Promise<ShoppingItem[]>;
  /** Something already on the list is not added twice: it keeps the larger amount. */
  add(familyGroupId: string, items: readonly NewShoppingItem[]): Promise<void>;
  changeQuantity(shoppingItemId: string, quantity: number): Promise<void>;
  tick(shoppingItemId: string, ticked: boolean): Promise<void>;
  remove(shoppingItemId: string): Promise<void>;
  /**
   * Takes what is ticked off the list. `addToStock` also puts it in the pantry: use false when a
   * ticket of the same shopping is imported, or it would count twice. Only for adults.
   */
  finish(familyGroupId: string, options: { addToStock: boolean }): Promise<void>;
}

/** Only adults have a base list to see or change. */
export interface BaseListRepository {
  list(familyGroupId: string): Promise<BaseListItem[]>;
  /** Adds a product, or changes its amount. */
  save(familyGroupId: string, pantryItemId: string, quantity: number): Promise<void>;
  remove(familyGroupId: string, pantryItemId: string): Promise<void>;
}

export interface RestockHistory {
  /** What came into the pantry from `since` on, without products the family removed. */
  restocks(familyGroupId: string, since: Date): Promise<Restock[]>;
}
