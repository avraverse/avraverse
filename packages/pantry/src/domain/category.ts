/** The keys are saved data, so they are never translated. Apps show their own label for each one. */
export const CATEGORIES = [
  "despensa",
  "higiene",
  "bebe",
  "limpieza",
  "frescos",
  "farmacia",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Where something goes when nothing says otherwise. */
export const DEFAULT_CATEGORY: Category = "despensa";

export const isCategory = (value: unknown): value is Category =>
  CATEGORIES.includes(value as Category);
