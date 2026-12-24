'use server';

import {
  confirmMeal,
  getMissingIngredients,
  type NewMeal,
  type PackSize,
  type ProductUse,
  planMeal,
  savePackSize,
} from '@avraverse/cooking';
import { warnAboutLowStock } from '@avraverse/pantry';
import { addShoppingItems } from '@avraverse/shopping';
import { getTranslate } from '@/i18n/server';
import { PushLowStockNotifier } from '@/lib/pantry/push-low-stock-notifier';
import { type ActionResult, runFamilyAction } from '@/lib/pantry/run-family-action';

export async function planMealAction(meal: NewMeal): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) => planMeal(ports.menu, familyGroupId, meal));
}

export async function removeMealAction(mealId: string): Promise<ActionResult> {
  return runFamilyAction(({ ports }) => ports.menu.remove(mealId));
}

export async function confirmMealAction(
  mealId: string,
  uses: readonly ProductUse[],
): Promise<ActionResult> {
  const t = await getTranslate();
  return runFamilyAction(async ({ supabase, familyGroupId, ports }) => {
    const left = await confirmMeal(ports.menu, mealId, uses);
    warnAboutLowStock(new PushLowStockNotifier(supabase, familyGroupId, t), left);
  });
}

export async function undoMealAction(mealId: string): Promise<ActionResult> {
  return runFamilyAction(({ ports }) => ports.menu.undo(mealId));
}

export async function savePackSizeAction(
  pantryItemId: string,
  pack: PackSize,
): Promise<ActionResult> {
  return runFamilyAction(({ ports, familyGroupId }) =>
    savePackSize(ports.food, familyGroupId, pantryItemId, pack),
  );
}

/** Puts on the shopping list what the meals of these days need. `added` says how many products. */
export async function addMissingIngredientsAction(
  from: string,
  to: string,
): Promise<ActionResult & { added?: number }> {
  let added = 0;
  const result = await runFamilyAction(async ({ ports, familyGroupId }) => {
    const missing = await getMissingIngredients(
      { menu: ports.menu, products: ports.food },
      familyGroupId,
      { from, to },
    );
    added = missing.length;
    if (added === 0) return;
    await addShoppingItems(
      ports.shoppingList,
      familyGroupId,
      missing.map(({ product, name, quantity }) => ({
        pantryItemId: product?.id ?? null,
        name,
        category: product?.category ?? 'despensa',
        unit: product?.unit ?? null,
        quantity,
      })),
    );
  });
  return result.error ? result : { added };
}
