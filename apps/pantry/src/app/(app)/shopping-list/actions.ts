'use server';

import {
  addBaseListToShopping,
  addShoppingItems,
  checkQuantity,
  type NewShoppingItem,
  saveBaseListItem,
  type SuggestedBaseItem,
} from '@avraverse/shopping';
import { type ActionResult, runFamilyAction } from '@/lib/pantry/run-family-action';

export async function addToShoppingListAction(
  items: readonly NewShoppingItem[],
): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) =>
    addShoppingItems(ports.shoppingList, familyGroupId, items),
  );
}

export async function changeQuantityAction(id: string, quantity: number): Promise<ActionResult> {
  return runFamilyAction(async ({ ports }) =>
    ports.shoppingList.changeQuantity(id, checkQuantity(quantity)),
  );
}

export async function tickAction(id: string, ticked: boolean): Promise<ActionResult> {
  return runFamilyAction(({ ports }) => ports.shoppingList.tick(id, ticked));
}

export async function removeFromShoppingListAction(id: string): Promise<ActionResult> {
  return runFamilyAction(({ ports }) => ports.shoppingList.remove(id));
}

export async function finishShoppingAction(addToStock: boolean): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) =>
    ports.shoppingList.finish(familyGroupId, { addToStock }),
  );
}

/** `added` says how many products were missing at home. */
export async function addBaseListAction(): Promise<ActionResult & { added?: number }> {
  let added = 0;
  const result = await runFamilyAction(async ({ ports, familyGroupId }) => {
    added = await addBaseListToShopping(ports, familyGroupId);
  });
  return result.error ? result : { added };
}

export async function saveBaseListItemAction(item: SuggestedBaseItem): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) =>
    saveBaseListItem(ports.baseList, familyGroupId, item),
  );
}

export async function removeBaseListItemAction(pantryItemId: string): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) =>
    ports.baseList.remove(familyGroupId, pantryItemId),
  );
}
