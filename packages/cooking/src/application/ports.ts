import type {
  NewMeal,
  PackSize,
  PlannedMeal,
  Product,
  ProductUse,
  Recipe,
  RecipeDetails,
} from "../domain";

// Every port is asked on behalf of one family group. It rejects with a `CookingError` when a rule is
// broken and with a `StorageError` when the storage fails.

export interface RecipeRepository {
  /** By name, with their ingredients in order. */
  list(familyGroupId: string): Promise<Recipe[]>;
  find(familyGroupId: string, recipeId: string): Promise<Recipe | undefined>;
  /** Without an id it is a new recipe. Returns the id. */
  save(familyGroupId: string, details: RecipeDetails, recipeId?: string): Promise<string>;
  /** Its meals leave the menu too. What they used stays used. */
  remove(recipeId: string): Promise<void>;
}

/** How much is left of a product after a meal. */
export interface StockAfterMeal {
  readonly name: string;
  readonly unit: string | null;
  readonly stock: number;
  readonly minStock: number;
}

export interface MenuRepository {
  /** The meals of these days, both included. */
  meals(familyGroupId: string, from: string, to: string): Promise<PlannedMeal[]>;
  find(familyGroupId: string, mealId: string): Promise<PlannedMeal | undefined>;
  plan(familyGroupId: string, meal: NewMeal): Promise<void>;
  remove(mealId: string): Promise<void>;
  /** Takes the products out of the pantry, only once. Returns those that changed. */
  confirm(mealId: string, uses: readonly ProductUse[]): Promise<StockAfterMeal[]>;
  /** Puts back exactly what the meal took. */
  undo(mealId: string): Promise<void>;
}

/** The food of the pantry. */
export interface ProductRepository {
  list(familyGroupId: string): Promise<Product[]>;
  savePackSize(familyGroupId: string, pantryItemId: string, pack: PackSize): Promise<void>;
}
