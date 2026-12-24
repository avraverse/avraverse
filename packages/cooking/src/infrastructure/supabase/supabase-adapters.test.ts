import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { StorageError } from "../../application";
import { CookingError, type PlannedMeal, type Recipe } from "../../domain";
import { SupabaseMenuRepository } from "./supabase-menu-repository";
import { SupabaseProductRepository } from "./supabase-product-repository";
import { SupabaseRecipeRepository } from "./supabase-recipe-repository";

type Answer = { data?: unknown; error?: { message: string } };

/** A Supabase client that gives these answers in order and writes down every call. */
const supabaseWith = (...answers: Answer[]) => {
  const calls: [method: string, ...args: unknown[]][] = [];
  const query: unknown = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === "then"
          ? (resolve: (value: unknown) => void) =>
              resolve({ data: null, error: null, ...answers.shift() })
          : (...args: unknown[]) => {
              calls.push([method, ...args]);
              return query;
            },
    },
  );
  return { client: query as SupabaseClient, calls };
};

const recipeRow = {
  id: "recipe",
  name: "Pancakes",
  servings: 4,
  recipe_ingredients: [
    { position: 2, item_id: null, name: "Salt", amount: null, measure: null },
    { position: 1, item_id: "flour", name: "Flour", amount: "200", measure: "g" },
  ],
};
const recipe: Recipe = {
  id: "recipe",
  name: "Pancakes",
  servings: 4,
  ingredients: [
    { pantryItemId: "flour", name: "Flour", quantity: { amount: 200, measure: "g" } },
    { pantryItemId: null, name: "Salt", quantity: null },
  ],
};

describe("SupabaseRecipeRepository", () => {
  it("reads recipes with their ingredients in order", async () => {
    const { client } = supabaseWith({ data: [recipeRow] }, { data: recipeRow }, {});
    const recipes = new SupabaseRecipeRepository(client);
    expect(await recipes.list("moons")).toEqual([recipe]);
    expect(await recipes.find("moons", "recipe")).toEqual(recipe);
    expect(await recipes.find("moons", "nope")).toBeUndefined();
  });

  it("saves with the names that the database function reads", async () => {
    const { client, calls } = supabaseWith({ data: "recipe" });
    expect(await new SupabaseRecipeRepository(client).save("moons", recipe)).toBe("recipe");
    expect(calls).toEqual([
      [
        "rpc",
        "save_recipe",
        {
          p_family_group_id: "moons",
          p_recipe_id: null,
          p_name: "Pancakes",
          p_servings: 4,
          p_ingredients: [
            { item_id: "flour", name: "Flour", amount: 200, measure: "g" },
            { item_id: null, name: "Salt", amount: null, measure: null },
          ],
        },
      ],
    ]);
  });
});

describe("SupabaseMenuRepository", () => {
  const row = {
    id: "meal",
    planned_on: "2026-12-24",
    slot: "dinner",
    servings: 2,
    confirmed_at: null,
    recipes: recipeRow,
  };

  it("reads the meals of some days", async () => {
    const { client, calls } = supabaseWith({ data: [row] });
    const meal: PlannedMeal = {
      id: "meal",
      day: "2026-12-24",
      slot: "dinner",
      servings: 2,
      confirmed: false,
      recipe,
    };
    const meals = await new SupabaseMenuRepository(client).meals("moons", "2026-12-21", "2026-12-27");
    expect(meals).toEqual([meal]);
    expect(calls).toContainEqual(["gte", "planned_on", "2026-12-21"]);
    expect(calls).toContainEqual(["lte", "planned_on", "2026-12-27"]);
  });

  it("confirms a meal and says what is left", async () => {
    const { client, calls } = supabaseWith({
      data: [{ name: "Flour", unit: null, stock: "1.8", min_stock: "2" }],
    });
    const uses = [{ pantryItemId: "flour", quantity: 0.2 }];
    expect(await new SupabaseMenuRepository(client).confirm("meal", uses)).toEqual([
      { name: "Flour", unit: null, stock: 1.8, minStock: 2 },
    ]);
    expect(calls).toEqual([
      ["rpc", "confirm_meal", { p_meal_id: "meal", p_uses: [{ item_id: "flour", quantity: 0.2 }] }],
    ]);
  });

  it("tells a broken rule from a failure of the storage", async () => {
    const { client } = supabaseWith(
      { error: { message: "meal-already-confirmed" } },
      { error: { message: "connection lost" } },
    );
    const menu = new SupabaseMenuRepository(client);
    await expect(menu.confirm("meal", [])).rejects.toThrow(
      new CookingError("meal-already-confirmed"),
    );
    await expect(menu.undo("meal")).rejects.toThrow(new StorageError("connection lost"));
  });
});

describe("SupabaseProductRepository", () => {
  it("reads what is in a pack, when someone has said it", async () => {
    const row = { id: "flour", name: "Flour", category: "despensa", unit: null, stock: "2.5" };
    const { client } = supabaseWith({
      data: [
        { ...row, pack_amount: "1000", pack_measure: "g" },
        { ...row, pack_amount: null, pack_measure: null },
      ],
    });
    const products = await new SupabaseProductRepository(client).list("moons");
    expect(products.map(({ stock, pack }) => [stock, pack])).toEqual([
      [2.5, { amount: 1000, measure: "g" }],
      [2.5, null],
    ]);
  });
});
