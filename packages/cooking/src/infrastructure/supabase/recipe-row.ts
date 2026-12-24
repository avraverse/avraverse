import type { Measure, Recipe } from "../../domain";

/** What to ask for to build a recipe, on its own or inside a meal. */
export const RECIPE_COLUMNS =
  "id, name, servings, recipe_ingredients(position, item_id, name, amount, measure)";

export interface RecipeRow {
  id: string;
  name: string;
  servings: number;
  recipe_ingredients: {
    position: number;
    item_id: string | null;
    name: string;
    amount: number | string | null;
    measure: Measure | null;
  }[];
}

export const recipeFromRow = (row: RecipeRow): Recipe => ({
  id: row.id,
  name: row.name,
  servings: row.servings,
  ingredients: [...row.recipe_ingredients]
    .sort((a, b) => a.position - b.position)
    .map(({ item_id, name, amount, measure }) => ({
      pantryItemId: item_id,
      name,
      quantity: amount !== null && measure !== null ? { amount: Number(amount), measure } : null,
    })),
});
