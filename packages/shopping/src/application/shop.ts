import {
  baseListSince,
  checkQuantity,
  missingFromBaseList,
  type NewShoppingItem,
  newShoppingItem,
  type SuggestedBaseItem,
  suggestBaseList,
} from "../domain";
import type { BaseListRepository, RestockHistory, ShoppingListRepository } from "./ports";

export const addShoppingItems = async (
  shoppingList: ShoppingListRepository,
  familyGroupId: string,
  items: readonly NewShoppingItem[],
): Promise<void> => shoppingList.add(familyGroupId, items.map(newShoppingItem));

/** Fills the shopping list with what is missing from the base list. Returns how many products. */
export const addBaseListToShopping = async (
  ports: { shoppingList: ShoppingListRepository; baseList: BaseListRepository },
  familyGroupId: string,
): Promise<number> => {
  const missing = missingFromBaseList(await ports.baseList.list(familyGroupId));
  if (missing.length > 0) await ports.shoppingList.add(familyGroupId, missing);
  return missing.length;
};

export const saveBaseListItem = async (
  baseList: BaseListRepository,
  familyGroupId: string,
  item: SuggestedBaseItem,
): Promise<void> => baseList.save(familyGroupId, item.pantryItemId, checkQuantity(item.quantity));

/** Products bought almost every month, for a person to confirm. */
export const getBaseListSuggestions = async (
  ports: { baseList: BaseListRepository; history: RestockHistory },
  familyGroupId: string,
  now: Date,
): Promise<SuggestedBaseItem[]> => {
  const [baseList, restocks] = await Promise.all([
    ports.baseList.list(familyGroupId),
    ports.history.restocks(familyGroupId, baseListSince(now)),
  ]);
  return suggestBaseList(restocks, baseList, now);
};
