export type CookingErrorCode =
  | "recipe-name-missing"
  | "ingredient-name-missing"
  | "ingredient-amount-invalid"
  | "servings-invalid"
  | "meal-invalid"
  | "recipe-not-found"
  | "meal-not-found"
  | "meal-already-confirmed"
  | "meal-not-confirmed"
  | "product-not-found";

/** A broken cooking rule. Apps turn the code into a text in the family's language. */
export class CookingError extends Error {
  constructor(readonly code: CookingErrorCode) {
    super(code);
    this.name = "CookingError";
  }
}
