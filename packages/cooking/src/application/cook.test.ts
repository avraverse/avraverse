import { describe, expect, it, vi } from "vitest";
import {
  confirmMeal,
  getMissingIngredients,
  type MenuRepository,
  type ProductRepository,
  planMeal,
  type RecipeRepository,
  savePackSize,
  saveRecipe,
} from ".";

const fake = <T>(methods: Partial<T>) => methods as T;

describe("cooking", () => {
  it("checks what a person writes before saving it", async () => {
    const write = vi.fn();
    const recipes = fake<RecipeRepository>({ save: write });
    const menu = fake<MenuRepository>({ plan: write, confirm: write });
    const products = fake<ProductRepository>({ savePackSize: write });
    const recipe = { name: "", servings: 4, ingredients: [] };
    await expect(saveRecipe(recipes, "moons", recipe)).rejects.toThrow("recipe-name-missing");
    const meal = { recipeId: "r", day: "tomorrow", slot: "lunch", servings: 1 } as const;
    await expect(planMeal(menu, "moons", meal)).rejects.toThrow("meal-invalid");
    const uses = [{ pantryItemId: "rice", quantity: -1 }];
    await expect(confirmMeal(menu, "meal", uses)).rejects.toThrow("ingredient-amount-invalid");
    await expect(
      savePackSize(products, "moons", "rice", { amount: 0, measure: "g" }),
    ).rejects.toThrow("ingredient-amount-invalid");
    expect(write).not.toHaveBeenCalled();
  });

  it("looks for what is missing in the days it is asked for", async () => {
    const meals = vi.fn(async () => []);
    const ports = {
      menu: fake<MenuRepository>({ meals }),
      products: fake<ProductRepository>({ list: async () => [] }),
    };
    const days = { from: "2026-12-24", to: "2026-12-27" };
    expect(await getMissingIngredients(ports, "moons", days)).toEqual([]);
    expect(meals).toHaveBeenCalledWith("moons", "2026-12-24", "2026-12-27");
  });
});
