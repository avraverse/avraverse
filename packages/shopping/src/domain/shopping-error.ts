export type ShoppingErrorCode =
  | "item-name-missing"
  | "quantity-not-positive"
  | "not-an-adult"
  | "nothing-ticked";

/** A broken shopping rule. Apps turn the code into a text in the family's language. */
export class ShoppingError extends Error {
  constructor(readonly code: ShoppingErrorCode) {
    super(code);
    this.name = "ShoppingError";
  }
}
