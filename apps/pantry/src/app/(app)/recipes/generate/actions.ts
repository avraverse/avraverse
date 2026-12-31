'use server';

import { addShoppingItems } from '@avraverse/shopping';
import { type ActionResult, runFamilyAction } from '@/lib/pantry/run-family-action';

/** Puts the ingredients a generated recipe is missing on the shopping list. */
export async function addMissingToShoppingAction(names: string[]): Promise<ActionResult> {
  const clean = [...new Set(names.map((name) => name.trim()).filter(Boolean))].slice(0, 20);
  if (clean.length === 0) return {};
  return runFamilyAction(({ ports, familyGroupId }) =>
    addShoppingItems(
      ports.shoppingList,
      familyGroupId,
      clean.map((name) => ({
        pantryItemId: null,
        name,
        category: 'despensa',
        unit: null,
        quantity: 1,
      })),
    ),
  );
}
