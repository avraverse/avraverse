'use server';

import { type RecipeDetails, saveRecipe } from '@avraverse/cooking';
import { type ActionResult, runFamilyAction } from '@/lib/pantry/run-family-action';

/** Without an id it is a new recipe. */
export async function saveRecipeAction(
  details: RecipeDetails,
  recipeId?: string,
): Promise<ActionResult & { id?: string }> {
  let id: string | undefined;
  const result = await runFamilyAction(async ({ ports, familyGroupId }) => {
    id = await saveRecipe(ports.recipes, familyGroupId, details, recipeId);
  });
  return result.error ? result : { id };
}

export async function removeRecipeAction(recipeId: string): Promise<ActionResult> {
  return runFamilyAction(({ ports }) => ports.recipes.remove(recipeId));
}
