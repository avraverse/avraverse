import { CookingError } from "./cooking-error";
import { checkServings, type Recipe } from "./recipe";

export const MEAL_SLOTS = ["breakfast", "lunch", "snack", "dinner"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export interface NewMeal {
  readonly recipeId: string;
  /** "YYYY-MM-DD". */
  readonly day: string;
  readonly slot: MealSlot;
  readonly servings: number;
}

export interface PlannedMeal {
  readonly id: string;
  readonly day: string;
  readonly slot: MealSlot;
  readonly servings: number;
  readonly recipe: Recipe;
  /** Someone cooked it, and the pantry already has less. */
  readonly confirmed: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** A real day, not only something that looks like one: 30 February is not. */
export const isDay = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

export const addDays = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** The seven days of a week, from Monday. */
export const weekOf = (day: string): string[] => {
  const sinceMonday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => addDays(day, index - sinceMonday));
};

export const newMeal = (input: NewMeal): NewMeal => {
  if (!input.recipeId || !isDay(input.day) || !MEAL_SLOTS.includes(input.slot)) {
    throw new CookingError("meal-invalid");
  }
  return { ...input, servings: checkServings(input.servings) };
};
