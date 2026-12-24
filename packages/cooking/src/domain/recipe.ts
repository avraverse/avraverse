import { CookingError } from "./cooking-error";
import { MEASURES, type Measure } from "./product";

export interface Ingredient {
  /** The product it uses, or null when the family does not have it in the pantry. */
  readonly pantryItemId: string | null;
  readonly name: string;
  /** Null for "to taste". */
  readonly quantity: { readonly amount: number; readonly measure: Measure } | null;
}

export interface RecipeDetails {
  readonly name: string;
  /** How many people the amounts are for. */
  readonly servings: number;
  readonly ingredients: readonly Ingredient[];
}

export interface Recipe extends RecipeDetails {
  readonly id: string;
}

export const checkServings = (servings: number): number => {
  if (!Number.isInteger(servings) || servings < 1 || servings > 100) {
    throw new CookingError("servings-invalid");
  }
  return servings;
};

const ingredient = ({ pantryItemId, name, quantity }: Ingredient): Ingredient => {
  if (!name.trim()) throw new CookingError("ingredient-name-missing");
  if (
    quantity &&
    !(quantity.amount > 0 && Number.isFinite(quantity.amount) && MEASURES.includes(quantity.measure))
  ) {
    throw new CookingError("ingredient-amount-invalid");
  }
  return { pantryItemId, name: name.trim(), quantity };
};

/** Tidies up what someone writes, and rejects what cannot be cooked with. */
export const recipeDetails = (input: RecipeDetails): RecipeDetails => {
  const name = input.name.trim();
  if (!name) throw new CookingError("recipe-name-missing");
  return {
    name,
    servings: checkServings(input.servings),
    ingredients: input.ingredients.map(ingredient),
  };
};
