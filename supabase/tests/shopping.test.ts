import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

let database: Database;
let ana: Person;
let berta: Person;
let helper: Person;
let anaFamily: string;

type Line = { name: string; category?: string; quantity?: number; item_id?: string };
const add = (person: Person, ...lines: Line[]) =>
  person.run("select add_to_shopping_list($1, $2)", [
    anaFamily,
    JSON.stringify(lines.map((line) => ({ category: "despensa", quantity: 1, ...line }))),
  ]);
const listOf = async (person: Person) =>
  (await person.run("select name, quantity from shopping_items order by created_at, name")).map(
    ({ name, quantity }) => [name, Number(quantity)],
  );
const tick = (person: Person, name: string) =>
  person.run("update shopping_items set ticked_at = now() where name = $1", [name]);
const finish = (person: Person, addToStock = true) =>
  person.run("select finish_shopping($1, $2)", [anaFamily, addToStock]);
const addItem = (name: string, category = "despensa", stock = 1): Promise<string> =>
  one(
    ana.run(
      `insert into pantry_items (family_group_id, name, category, stock)
       values ($1, $2, $3, $4) returning id`,
      [anaFamily, name, category, stock],
    ),
  );
const stock = async () =>
  (
    await ana.run(
      "select name, category, stock from pantry_items where archived_at is null order by lower(name)",
    )
  ).map((row) => [row.name, row.category, Number(row.stock)]);

beforeAll(async () => {
  database = await createDatabase();
});

beforeEach(async () => {
  await database.clear();
  ana = await database.addPerson("ana@example.com");
  berta = await database.addPerson("berta@example.com");
  helper = await database.addPerson("helper@example.com", { allowed: false });
  anaFamily = await one(ana.run("select create_family_group('The Moons')"));
  await berta.run("select create_family_group('The Suns')");
  const invitation = await one(
    ana.run("select invite_to_family_group($1, 'helper@example.com', 'helper', '{cleaning}')", [
      anaFamily,
    ]),
  );
  await helper.run("select accept_invitation($1)", [invitation]);
});

describe("the shopping list", () => {
  it("does not add the same thing twice, and keeps the larger amount", async () => {
    await add(ana, { name: "Milk", quantity: 2 }, { name: " milk ", quantity: 3 });
    await add(ana, { name: "MILK", quantity: 1 });
    expect(await listOf(ana)).toEqual([["Milk", 3]]);
  });

  it("takes the tick off when more is needed", async () => {
    await add(ana, { name: "Milk", quantity: 2 });
    await tick(ana, "Milk");
    const ticked = "select ticked_at is not null from shopping_items";
    await add(ana, { name: "Milk", quantity: 2 });
    expect(await one(ana.run(ticked))).toBe(true);
    await add(ana, { name: "Milk", quantity: 4 });
    expect(await one(ana.run(ticked))).toBe(false);
  });

  it("is private to the family", async () => {
    await add(ana, { name: "Milk" });
    expect(await listOf(berta)).toEqual([]);
    await expect(add(berta, { name: "Bread" })).rejects.toThrow("row-level security");
    await expect(finish(berta)).rejects.toThrow("not-an-adult");
    await expect(database.anonymous("select * from shopping_items")).rejects.toThrow(
      "permission denied",
    );
  });

  it("shows a helper only their areas, to add and tick but not to finish", async () => {
    await add(ana, { name: "Milk", category: "frescos" }, { name: "Soap", category: "higiene" });
    await add(helper, { name: "Bleach", category: "limpieza" });
    // The same name in a hidden category gives nothing away.
    await add(helper, { name: "Soap", category: "limpieza" });
    expect((await listOf(helper)).map(([name]) => name).sort()).toEqual(["Bleach", "Soap"]);
    expect(await listOf(ana)).toHaveLength(4);
    await expect(add(helper, { name: "Bread" })).rejects.toThrow("row-level security");
    await tick(helper, "Milk");
    await tick(helper, "Bleach");
    expect(await ana.run("select name from shopping_items where ticked_at is not null")).toEqual([
      { name: "Bleach" },
    ]);
    await expect(finish(helper)).rejects.toThrow("not-an-adult");
  });
});

describe("finish_shopping", () => {
  it("puts what is ticked in the pantry, once, and leaves the rest on the list", async () => {
    const rice = await addItem("Rice");
    await add(
      ana,
      { name: "Basmati", item_id: rice, quantity: 2 },
      { name: "eggs", category: "frescos", quantity: 6 },
      { name: "Milk" },
    );
    await tick(ana, "Basmati");
    await tick(ana, "eggs");
    await finish(ana);
    expect(await stock()).toEqual([
      ["eggs", "frescos", 6],
      ["Rice", "despensa", 3],
    ]);
    expect(await listOf(ana)).toEqual([["Milk", 1]]);
    expect(await ana.run("select kind, quantity::int from stock_changes order by quantity")).toEqual(
      [
        { kind: "restocked", quantity: 2 },
        { kind: "restocked", quantity: 6 },
      ],
    );
    await expect(finish(ana)).rejects.toThrow("nothing-ticked");
    expect((await stock()).at(-1)).toEqual(["Rice", "despensa", 3]);
  });

  it("uses a product with the same name, and a new one when the old was removed", async () => {
    await addItem("Rice");
    const jam = await addItem("Jam");
    await ana.run("update pantry_items set archived_at = now() where id = $1", [jam]);
    await add(ana, { name: "RICE" }, { name: "Jam", item_id: jam, quantity: 2 });
    await ana.run("update shopping_items set ticked_at = now()");
    await finish(ana);
    expect(await stock()).toEqual([
      ["Jam", "despensa", 2],
      ["Rice", "despensa", 2],
    ]);
  });

  it("leaves the stock alone when a ticket brings it", async () => {
    await addItem("Rice");
    await add(ana, { name: "Rice" });
    await tick(ana, "Rice");
    await finish(ana, false);
    expect(await stock()).toEqual([["Rice", "despensa", 1]]);
    expect(await listOf(ana)).toEqual([]);
  });
});

describe("the base list", () => {
  it("is only for the adults of the family, with one amount for each product", async () => {
    const rice = await addItem("Rice");
    const save = `insert into base_list_items (item_id, family_group_id, quantity) values ($1, $2, $3)
      on conflict (item_id) do update set quantity = excluded.quantity`;
    await ana.run(save, [rice, anaFamily, 2]);
    await ana.run(save, [rice, anaFamily, 3]);
    expect(await ana.run("select quantity::int from base_list_items")).toEqual([{ quantity: 3 }]);
    for (const person of [berta, helper]) {
      expect(await person.run("select * from base_list_items")).toEqual([]);
      await expect(person.run(save, [rice, anaFamily, 9])).rejects.toThrow("row-level security");
    }
    await ana.run("delete from base_list_items");
    expect(await ana.run("select * from base_list_items")).toEqual([]);
  });
});
