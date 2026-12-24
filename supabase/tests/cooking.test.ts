import { MEAL_SLOTS, MEASURES } from "@avraverse/cooking";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

let database: Database;
let ana: Person;
let berta: Person;
let cook: Person;
let cleaner: Person;
let anaFamily: string;
let flour: string;
let eggs: string;
let recipe: string;
let meal: string;

const addItem = (name: string, category: string, stock: number): Promise<string> =>
  one(
    ana.run(
      `insert into pantry_items (family_group_id, name, category, stock)
       values ($1, $2, $3, $4) returning id`,
      [anaFamily, name, category, stock],
    ),
  );
const save = (person: Person, ingredients: object[], id: string | null = null): Promise<string> =>
  one(
    person.run("select save_recipe($1, $2, 'Pancakes', 4, $3)", [
      anaFamily,
      id,
      JSON.stringify(ingredients),
    ]),
  );
const plan = (person: Person): Promise<string> =>
  one(
    person.run(
      `insert into planned_meals (family_group_id, recipe_id, planned_on, slot, servings)
       values ($1, $2, '2026-12-24', 'dinner', 4) returning id`,
      [anaFamily, recipe],
    ),
  );
const confirm = (person: Person, uses: [item: string, quantity: number][]) =>
  person.run("select name, stock from confirm_meal($1, $2)", [
    meal,
    JSON.stringify(uses.map(([item_id, quantity]) => ({ item_id, quantity }))),
  ]);
const undo = (person: Person) => person.run("select undo_meal($1)", [meal]);
const stock = async () =>
  Object.fromEntries(
    (await ana.run("select name, stock from pantry_items")).map((row) => [
      row.name,
      Number(row.stock),
    ]),
  );
const changes = () => ana.run("select kind, quantity::float, meal_id from stock_changes");

beforeAll(async () => {
  database = await createDatabase();
});

beforeEach(async () => {
  await database.clear();
  ana = await database.addPerson("ana@example.com");
  berta = await database.addPerson("berta@example.com");
  anaFamily = await one(ana.run("select create_family_group('The Moons')"));
  await berta.run("select create_family_group('The Suns')");
  const invite = async (email: string, area: string) => {
    const helper = await database.addPerson(email, { allowed: false });
    const id = await one(
      ana.run("select invite_to_family_group($1, $2, 'helper', $3)", [
        anaFamily,
        email,
        `{${area}}`,
      ]),
    );
    await helper.run("select accept_invitation($1)", [id]);
    return helper;
  };
  cook = await invite("cook@example.com", "kitchen");
  cleaner = await invite("cleaner@example.com", "cleaning");
  flour = await addItem("Flour", "despensa", 2);
  eggs = await addItem("Eggs", "frescos", 1);
  recipe = await save(ana, [
    { item_id: flour, name: "Flour", amount: 200, measure: "g" },
    { name: " Salt " },
  ]);
  meal = await plan(ana);
});

describe("recipes", () => {
  it("replace all their ingredients when they are saved again, in order", async () => {
    expect(await save(ana, [{ name: "Milk", amount: 1, measure: "ml" }, { name: "Oil" }], recipe)).toBe(
      recipe,
    );
    expect(await ana.run("select name from recipe_ingredients order by position")).toEqual([
      { name: "Milk" },
      { name: "Oil" },
    ]);
  });

  it("change nothing when one ingredient is wrong", async () => {
    await expect(save(ana, [{ name: "Milk", amount: 1 }], recipe)).rejects.toThrow("check");
    expect(await ana.run("select name from recipe_ingredients order by position")).toEqual([
      { name: "Flour" },
      { name: "Salt" },
    ]);
  });

  it("keep an ingredient whose product was deleted", async () => {
    await ana.run("delete from pantry_items where id = $1", [flour]);
    expect(await ana.run("select name, item_id from recipe_ingredients where position = 1")).toEqual([
      { name: "Flour", item_id: null },
    ]);
  });
});

describe("who can use the menu", () => {
  const count = async (person: Person) =>
    Promise.all(
      ["recipes", "recipe_ingredients", "planned_meals"].map((table) =>
        one<number>(person.run(`select count(*)::int from ${table}`)),
      ),
    );

  it("is the family, and a kitchen helper to read", async () => {
    expect(await count(ana)).toEqual([1, 2, 1]);
    expect(await count(cook)).toEqual([1, 2, 1]);
    expect(await count(cleaner)).toEqual([0, 0, 0]);
    expect(await count(berta)).toEqual([0, 0, 0]);
    await expect(database.anonymous("select * from recipes")).rejects.toThrow("permission denied");
  });

  it("does not let a helper or another family write", async () => {
    for (const person of [cook, cleaner, berta]) {
      await expect(save(person, [])).rejects.toThrow("row-level security");
      await expect(save(person, [], recipe)).rejects.toThrow("recipe-not-found");
      await expect(plan(person)).rejects.toThrow("row-level security");
      await person.run("delete from planned_meals");
    }
    expect(await count(ana)).toEqual([1, 2, 1]);
  });

  it("does not let anyone mark a meal without taking the stock", async () => {
    await expect(ana.run("update planned_meals set confirmed_at = now()")).rejects.toThrow(
      "permission denied",
    );
  });

  it("knows the same measures and meals as the app", async () => {
    for (const measure of MEASURES) await save(ana, [{ name: "x", amount: 1, measure }]);
    for (const slot of MEAL_SLOTS) {
      await ana.run(
        `insert into planned_meals (family_group_id, recipe_id, planned_on, slot, servings)
         values ($1, $2, '2026-12-24', $3, 1)`,
        [anaFamily, recipe, slot],
      );
    }
  });
});

describe("confirm_meal", () => {
  it("takes what the meal used, once", async () => {
    expect(
      (await confirm(ana, [[flour, 0.2], [flour, 0.1], [eggs, 0]])).map(({ name }) => name),
    ).toEqual(["Flour"]);
    expect(await stock()).toEqual({ Flour: 1.7, Eggs: 1 });
    expect(await changes()).toEqual([{ kind: "consumed", quantity: 0.3, meal_id: meal }]);
    await expect(confirm(ana, [[flour, 1]])).rejects.toThrow("meal-already-confirmed");
    expect(await stock()).toEqual({ Flour: 1.7, Eggs: 1 });
  });

  it("lets a kitchen helper do it, and undo it", async () => {
    await confirm(cook, [[flour, 1]]);
    expect(await stock()).toEqual({ Flour: 1, Eggs: 1 });
    await undo(cook);
    expect(await stock()).toEqual({ Flour: 2, Eggs: 1 });
  });

  it("does not let a cleaning helper or another family do it", async () => {
    for (const person of [cleaner, berta]) {
      await expect(confirm(person, [])).rejects.toThrow("meal-not-found");
      await expect(undo(person)).rejects.toThrow("meal-not-found");
    }
  });

  it("changes nothing when a product is not theirs", async () => {
    const bleach = await addItem("Bleach", "limpieza", 1);
    await expect(confirm(cook, [[flour, 1], [bleach, 1]])).rejects.toThrow("product-not-found");
    expect(await stock()).toEqual({ Flour: 2, Eggs: 1, Bleach: 1 });
    expect(await one(ana.run("select confirmed_at from planned_meals"))).toBeNull();
  });
});

describe("undo_meal", () => {
  it("puts back only what was really taken, and leaves no trace in the history", async () => {
    await confirm(ana, [[flour, 5], [eggs, 1]]);
    expect(await stock()).toEqual({ Flour: 0, Eggs: 0 });
    await ana.run("select change_stock($1, 3)", [flour]);
    await undo(ana);
    expect(await stock()).toEqual({ Flour: 5, Eggs: 1 });
    expect(await changes()).toEqual([{ kind: "restocked", quantity: 3, meal_id: null }]);
    await expect(undo(ana)).rejects.toThrow("meal-not-confirmed");
    await confirm(ana, [[eggs, 1]]);
    expect(await stock()).toEqual({ Flour: 5, Eggs: 0 });
  });

  it("keeps the history when the recipe is deleted", async () => {
    await confirm(ana, [[eggs, 1]]);
    await ana.run("delete from recipes");
    expect(await changes()).toEqual([{ kind: "consumed", quantity: 1, meal_id: null }]);
  });
});
