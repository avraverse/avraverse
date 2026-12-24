export type PantryErrorCode =
  | "item-name-missing"
  | "category-unknown"
  | "item-not-found"
  | "out-of-stock"
  | "amount-not-positive"
  | "period-unknown"
  | "start-date-invalid"
  | "currency-unknown"
  | "budget-not-found"
  | "purchase-date-invalid"
  | "purchase-tag-missing"
  | "purchase-tag-unknown"
  | "purchase-not-found"
  | "purchase-not-manual";

/** A broken pantry rule. Apps turn the code into a text in the family's language. */
export class PantryError extends Error {
  constructor(readonly code: PantryErrorCode) {
    super(code);
    this.name = "PantryError";
  }
}
