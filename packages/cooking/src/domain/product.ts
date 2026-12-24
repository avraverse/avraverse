import { CookingError } from "./cooking-error";

/** How recipes measure. A piece is one egg or one onion. */
export const MEASURES = ["g", "ml", "piece"] as const;
export type Measure = (typeof MEASURES)[number];

/** What is in one unit of stock: 1000 g in a bag of flour, 12 pieces in a box of eggs. */
export interface PackSize {
  readonly amount: number;
  readonly measure: Measure;
}

/** A product of the pantry, as the kitchen sees it. */
export interface Product {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly unit: string | null;
  /** In packs. It can be part of one. */
  readonly stock: number;
  /** Null until the family says it. */
  readonly pack: PackSize | null;
}

export const packSize = ({ amount, measure }: PackSize): PackSize => {
  if (!(amount > 0 && Number.isFinite(amount) && MEASURES.includes(measure))) {
    throw new CookingError("ingredient-amount-invalid");
  }
  return { amount, measure };
};
