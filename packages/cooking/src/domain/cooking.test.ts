import { describe, expect, it } from "vitest";
import {
  type CookingErrorCode,
  type Ingredient,
  isDay,
  mealIngredients,
  missingIngredients,
  type NewMeal,
  needsPackSize,
  newMeal,
  type PlannedMeal,
  type Product,
  packSize,
  productUses,
  recipeDetails,
  weekOf,
} from ".";

const product = (name: string, stock: number, pack: Product["pack"] = null): Product => ({
  id: `id-${name}`,
  name,
  category: "despensa",
  unit: null,
  stock,
  pack,
});
const uses = (
  name: string,
  amount?: number,
  measure: "g" | "ml" | "piece" = "g",
): Ingredient => ({
  pantryItemId: `id-${name}`,
  name,
  quantity: amount === undefined ? null : { amount, measure },
});
const meal = (ingredients: Ingredient[], servings = 4): PlannedMeal => ({
  id: "meal",
  day: "2026-12-24",
  slot: "dinner",
  servings,
  confirmed: false,
  recipe: { id: "recipe", name: "Pancakes", servings: 4, ingredients },
});
const kilo = { amount: 1000, measure: "g" } as const;
const throwsCode = (run: () => unknown, code: CookingErrorCode) => expect(run).toThrow(code);

describe("recipeDetails", () => {
  const pancakes = { name: " Pancakes ", servings: 4, ingredients: [uses("Flour", 200)] };

  it("tidies up what someone writes", () => {
    expect(
      recipeDetails({ ...pancakes, ingredients: [{ ...uses("Salt"), name: " Salt " }] }),
    ).toEqual({ name: "Pancakes", servings: 4, ingredients: [uses("Salt")] });
  });

  it("rejects what cannot be cooked with", () => {
    throwsCode(() => recipeDetails({ ...pancakes, name: " " }), "recipe-name-missing");
    for (const servings of [0, 1.5, 101, Number.NaN]) {
      throwsCode(() => recipeDetails({ ...pancakes, servings }), "servings-invalid");
    }
    const withIngredient = (ingredient: Ingredient) => () =>
      recipeDetails({ ...pancakes, ingredients: [ingredient] });
    throwsCode(withIngredient({ ...uses("x", 1), name: "" }), "ingredient-name-missing");
    throwsCode(withIngredient(uses("Flour", 0)), "ingredient-amount-invalid");
    throwsCode(withIngredient(uses("Flour", Number.NaN)), "ingredient-amount-invalid");
  });
});

describe("the days of the menu", () => {
  it("start on Monday, also across a year", () => {
    expect(weekOf("2027-01-03")).toEqual(weekOf("2026-12-28"));
    expect(weekOf("2026-12-31")[0]).toBe("2026-12-28");
    expect(weekOf("2026-12-31")[6]).toBe("2027-01-03");
  });

  it("are real days", () => {
    expect(["2026-12-24", "2026-02-30", "2026-13-01", "today"].map(isDay)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    const planned: NewMeal = { recipeId: "r", day: "2026-12-24", slot: "lunch", servings: 2 };
    expect(newMeal(planned)).toEqual(planned);
    throwsCode(() => newMeal({ ...planned, day: "2026-02-30" }), "meal-invalid");
    throwsCode(() => newMeal({ ...planned, slot: "brunch" as "lunch" }), "meal-invalid");
  });
});

describe("mealIngredients", () => {
  it("counts for the people who eat, and turns grams into packs", () => {
    const [flour] = mealIngredients(meal([uses("Flour", 200)], 6), [product("Flour", 2, kilo)]);
    expect(flour).toMatchObject({ quantity: { amount: 300 }, packs: 0.3 });
  });

  it("recipe 3 eggs deducts 3/24 of a 24-egg pack, leaving 21 eggs", () => {
    const eggs = product("Eggs", 1, { amount: 24, measure: "piece" });
    const [line] = mealIngredients(meal([uses("Eggs", 3, "piece")]), [eggs]);
    expect(line?.packs).toBe(0.125);
    expect((1 - (line?.packs ?? 0)) * 24).toBe(21);
  });

  it("does not guess when nobody has said how much is in a pack", () => {
    const eggs = product("Eggs", 1, kilo);
    const [line] = mealIngredients(meal([uses("Eggs", 3, "piece")]), [eggs]);
    expect(line?.packs).toBeNull();
    expect(needsPackSize(uses("Eggs", 3, "piece"), eggs)).toBe(true);
    expect(needsPackSize(uses("Eggs", 3), eggs)).toBe(false);
    expect(needsPackSize(uses("Eggs"), eggs)).toBe(false);
    expect(needsPackSize(uses("Eggs", 3), null)).toBe(false);
  });

  it("finds a product that was deleted and added again", () => {
    const again = { ...product("flour", 1, kilo), id: "new" };
    expect(mealIngredients(meal([uses("Flour", 500)]), [again])[0]).toMatchObject({
      product: again,
      packs: 0.5,
    });
  });
});

describe("productUses", () => {
  it("leaves out what was not used, and rejects what is not an amount", () => {
    const use = (quantity: number) => ({ pantryItemId: "flour", quantity });
    expect(productUses([use(0), use(0.2)])).toEqual([use(0.2)]);
    throwsCode(() => productUses([use(-1)]), "ingredient-amount-invalid");
    throwsCode(() => productUses([use(Number.NaN)]), "ingredient-amount-invalid");
  });
});

describe("missingIngredients", () => {
  const missing = (meals: PlannedMeal[], products: Product[]) =>
    missingIngredients(meals, products).map(({ name, quantity }) => [name, quantity]);

  it("adds up every meal before it compares with what is at home", () => {
    const meals = [meal([uses("Flour", 600)]), meal([uses("Flour", 600)])];
    expect(missing(meals, [product("Flour", 1, kilo)])).toEqual([["Flour", 1]]);
    expect(missing(meals, [product("Flour", 1.2, kilo)])).toEqual([]);
    expect(missing(meals.slice(1), [product("Flour", 1, kilo)])).toEqual([]);
  });

  it("does not count what was already cooked", () => {
    expect(missing([{ ...meal([uses("Flour", 600)]), confirmed: true }], [])).toEqual([]);
  });

  it("asks for one of what is not in the pantry, or has run out", () => {
    const meals = [meal([uses("Yeast", 5), uses("yeast"), uses("Salt"), uses("Eggs", 3, "piece")])];
    expect(missing(meals, [product("Salt", 0), product("Eggs", 1)])).toEqual([
      ["Yeast", 1],
      ["Salt", 1],
    ]);
  });
});

describe("packSize", () => {
  it("is more than nothing", () => {
    expect(packSize(kilo)).toEqual(kilo);
    throwsCode(() => packSize({ ...kilo, amount: 0 }), "ingredient-amount-invalid");
  });
});
