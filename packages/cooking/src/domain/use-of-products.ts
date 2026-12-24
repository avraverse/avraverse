import { CookingError } from "./cooking-error";
import type { PlannedMeal } from "./meal";
import type { PackSize, Product } from "./product";
import type { Ingredient } from "./recipe";

/** What a meal takes from one product, in packs. */
export interface ProductUse {
  readonly pantryItemId: string;
  readonly quantity: number;
}

/** An ingredient for the people of one meal, with the product of the pantry that it uses. */
export interface MealIngredient {
  readonly name: string;
  readonly quantity: Ingredient["quantity"];
  readonly product: Product | null;
  /** In packs. Null when nobody has said how much is in one, or it is "to taste". */
  readonly packs: number | null;
}

/** Something to buy, in whole packs. */
export interface MissingIngredient {
  /** Null when the family does not have the product in the pantry. */
  readonly product: Product | null;
  readonly name: string;
  readonly quantity: number;
}

/** Enough decimals for a gram of a big bag, and none of the noise of dividing. */
const tidy = (value: number): number => Math.round(value * 1e6) / 1e6;

/** Turns an amount of a recipe into packs. */
export const packsFor = (amount: number, pack: PackSize): number => tidy(amount / pack.amount);

/** By its id or, when the product was deleted and added again, by its name. */
export const productOf = (
  { pantryItemId, name }: Pick<Ingredient, "pantryItemId" | "name">,
  products: readonly Product[],
): Product | null =>
  products.find(({ id }) => id === pantryItemId) ??
  products.find((product) => product.name.toLowerCase() === name.toLowerCase()) ??
  null;

/** Someone still has to say how much is in a pack before this ingredient can lower the stock. */
export const needsPackSize = (
  { quantity }: Pick<Ingredient, "quantity">,
  product: Product | null,
): boolean => quantity !== null && product !== null && product.pack?.measure !== quantity.measure;

/** The ingredients of a meal, for the people who eat and not for those of the recipe. */
export const mealIngredients = (
  { recipe, servings }: Pick<PlannedMeal, "recipe" | "servings">,
  products: readonly Product[],
): MealIngredient[] =>
  recipe.ingredients.map((ingredient) => {
    const product = productOf(ingredient, products);
    const quantity = ingredient.quantity && {
      ...ingredient.quantity,
      amount: tidy((ingredient.quantity.amount * servings) / recipe.servings),
    };
    const packs =
      quantity && product?.pack && !needsPackSize(ingredient, product)
        ? packsFor(quantity.amount, product.pack)
        : null;
    return { name: ingredient.name, quantity, product, packs };
  });

/** What to take from the pantry after a person has checked the amounts. */
export const productUses = (uses: readonly ProductUse[]): ProductUse[] => {
  if (uses.some(({ quantity }) => !(quantity >= 0 && Number.isFinite(quantity)))) {
    throw new CookingError("ingredient-amount-invalid");
  }
  return uses.filter(({ quantity }) => quantity > 0);
};

/**
 * What the family has to buy to cook these meals. Where nobody has said how much is in a pack, one
 * is enough as long as there is any at home. Something "to taste" only counts when there is none.
 */
export const missingIngredients = (
  meals: readonly PlannedMeal[],
  products: readonly Product[],
): MissingIngredient[] => {
  const needed = new Map<string, { product: Product | null; name: string; packs: number }>();
  for (const meal of meals.filter(({ confirmed }) => !confirmed)) {
    for (const { name, product, packs } of mealIngredients(meal, products)) {
      const key = product?.id ?? name.toLowerCase();
      const before = needed.get(key) ?? { product, name: product?.name ?? name, packs: 0 };
      needed.set(key, { ...before, packs: before.packs + (packs ?? 0) });
    }
  }
  return [...needed.values()]
    .map(({ product, name, packs }) => {
      const stock = product?.stock ?? 0;
      const short = Math.ceil(tidy(packs - stock));
      return { product, name, quantity: stock === 0 ? Math.max(1, short) : short };
    })
    .filter(({ quantity }) => quantity > 0);
};
