import {
  type MissingIngredient,
  missingIngredients,
  type NewMeal,
  newMeal,
  type PackSize,
  type ProductUse,
  packSize,
  productUses,
  type RecipeDetails,
  recipeDetails,
} from "../domain";
import type {
  MenuRepository,
  ProductRepository,
  RecipeRepository,
  StockAfterMeal,
} from "./ports";

export const saveRecipe = async (
  recipes: RecipeRepository,
  familyGroupId: string,
  details: RecipeDetails,
  recipeId?: string,
): Promise<string> => recipes.save(familyGroupId, recipeDetails(details), recipeId);

export const planMeal = async (
  menu: MenuRepository,
  familyGroupId: string,
  meal: NewMeal,
): Promise<void> => menu.plan(familyGroupId, newMeal(meal));

/** Someone cooked the meal and checked what it used. */
export const confirmMeal = async (
  menu: MenuRepository,
  mealId: string,
  uses: readonly ProductUse[],
): Promise<StockAfterMeal[]> => menu.confirm(mealId, productUses(uses));

export const savePackSize = async (
  products: ProductRepository,
  familyGroupId: string,
  pantryItemId: string,
  pack: PackSize,
): Promise<void> => products.savePackSize(familyGroupId, pantryItemId, packSize(pack));

/** What to buy for the meals of these days that nobody has cooked yet. */
export const getMissingIngredients = async (
  ports: { menu: MenuRepository; products: ProductRepository },
  familyGroupId: string,
  { from, to }: { from: string; to: string },
): Promise<MissingIngredient[]> => {
  const [meals, products] = await Promise.all([
    ports.menu.meals(familyGroupId, from, to),
    ports.products.list(familyGroupId),
  ]);
  return missingIngredients(meals, products);
};
