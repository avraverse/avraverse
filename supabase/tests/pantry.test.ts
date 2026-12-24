import { CATEGORIES, PURCHASE_TAGS } from "@avraverse/pantry";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

const FAMILY_TABLES = [
  "pantry_items",
  "item_prices",
  "stock_changes",
  "price_history",
  "purchases",
  "purchase_lines",
  "budgets",
];

let database: Database;
let ana: Person;
let berta: Person;
let anaFamily: string;
let bertaFamily: string;

const addItem = (person: Person, family: string, name: string, stock: number): Promise<string> =>
  one(
    person.run(
      `insert into pantry_items (family_group_id, name, category, stock)
       values ($1, $2, 'despensa', $3) returning id`,
      [family, name, stock],
    ),
  );
const line = (name: string, quantity: number, unit_price = 1, category = "despensa") => ({
  name,
  quantity,
  unit_price,
  category,
});
const importTicket = (person: Person, family: string, ...lines: object[]): Promise<string> =>
  one(
    person.run("select import_ticket($1, '2026-05-04', $2)", [family, JSON.stringify(lines)]),
  );
/** The stock of every item the person can see, by name. */
const stockOf = async (person: Person) =>
  Object.fromEntries(
    (await person.run("select name, stock from pantry_items order by name")).map((row) => [
      row.name,
      Number(row.stock),
    ]),
  );
const count = (person: Person, table: string) =>
  one<number>(person.run(`select count(*)::int from ${table}`));

beforeAll(async () => {
  database = await createDatabase();
});

beforeEach(async () => {
  await database.clear();
  ana = await database.addPerson("ana@example.com");
  berta = await database.addPerson("berta@example.com");
  anaFamily = await one(ana.run("select create_family_group('The Moons')"));
  bertaFamily = await one(berta.run("select create_family_group('The Suns')"));
});

describe("privacy between two families", () => {
  let milk: string;
  let purchase: string;

  beforeEach(async () => {
    purchase = await importTicket(ana, anaFamily, line("Milk", 2));
    milk = await one(ana.run("select id from pantry_items"));
    await ana.run("insert into price_history (family_group_id, item_id, price) values ($1, $2, 1)", [
      anaFamily,
      milk,
    ]);
    await ana.run(
      `insert into budgets (family_group_id, amount, period, starts_on, ends_on)
       values ($1, 100, 'monthly', '2026-05-01', '2026-06-01')`,
      [anaFamily],
    );
  });

  it.each(FAMILY_TABLES)("shows %s only to the family", async (table) => {
    expect(await count(ana, table)).toBe(1);
    expect(await count(berta, table)).toBe(0);
    await expect(database.anonymous(`select * from ${table}`)).rejects.toThrow("permission denied");
  });

  it("does not let another family change or delete anything", async () => {
    await berta.run("update pantry_items set stock = 99");
    await berta.run("update purchases set total = 99");
    await berta.run("update budgets set amount = 99");
    await berta.run("delete from pantry_items");
    await berta.run("delete from purchases");
    expect(await stockOf(ana)).toEqual({ Milk: 2 });
    expect(Number(await one(ana.run("select total from purchases")))).toBe(2);
    expect(Number(await one(ana.run("select amount from budgets")))).toBe(100);
  });

  it("does not let another family use the functions on its data", async () => {
    await expect(berta.run("select change_stock($1, -1)", [milk])).rejects.toThrow(
      "item-not-found",
    );
    await expect(berta.run("select remove_purchase($1, true)", [purchase])).rejects.toThrow(
      "purchase-not-found",
    );
    await expect(importTicket(berta, anaFamily, line("Bread", 1))).rejects.toThrow(
      "row-level security",
    );
    expect(await stockOf(ana)).toEqual({ Milk: 2 });
  });

  it("does not let anyone put a row in another family", async () => {
    await expect(addItem(berta, anaFamily, "Bread", 1)).rejects.toThrow("row-level security");
    const bread = await addItem(berta, bertaFamily, "Bread", 1);
    await expect(
      berta.run("update pantry_items set family_group_id = $1 where id = $2", [anaFamily, bread]),
    ).rejects.toThrow("row-level security");
  });

  it("does not let a row point at another family's item", async () => {
    await expect(
      berta.run(
        `insert into stock_changes (family_group_id, item_id, kind, quantity)
         values ($1, $2, 'consumed', 1)`,
        [bertaFamily, milk],
      ),
    ).rejects.toThrow("foreign key");
  });

  it("does not let anyone rewrite the history", async () => {
    await expect(ana.run("update stock_changes set quantity = 9")).rejects.toThrow(
      "permission denied",
    );
    await expect(ana.run("delete from price_history")).rejects.toThrow("permission denied");
  });
});

describe("change_stock", () => {
  const change = (id: string, quantity: number) =>
    ana.run("select stock from change_stock($1, $2)", [id, quantity]);

  it("uses and adds, and writes both in the history", async () => {
    const rice = await addItem(ana, anaFamily, "Rice", 2);
    expect(Number(await one(change(rice, -1)))).toBe(1);
    expect(Number(await one(change(rice, 3)))).toBe(4);
    const history = await ana.run(
      "select kind, quantity::int from stock_changes order by changed_at",
    );
    expect(history).toEqual([
      { kind: "consumed", quantity: 1 },
      { kind: "restocked", quantity: 3 },
    ]);
  });

  it("stops at zero, and refuses to use what is not there", async () => {
    const rice = await addItem(ana, anaFamily, "Rice", 0.5);
    expect(Number(await one(change(rice, -1)))).toBe(0);
    await expect(change(rice, -1)).rejects.toThrow("out-of-stock");
    expect(await count(ana, "stock_changes")).toBe(1);
  });

  it("does not find an item that the family removed", async () => {
    const rice = await addItem(ana, anaFamily, "Rice", 2);
    await ana.run("update pantry_items set archived_at = now()");
    await expect(change(rice, -1)).rejects.toThrow("item-not-found");
  });
});

describe("import_ticket", () => {
  it("adds to the items the family has and creates the rest", async () => {
    const price =
      "select price from item_prices join pantry_items i on i.id = item_id where i.name = $1";
    await addItem(ana, anaFamily, "Milk", 1);
    await importTicket(ana, anaFamily, line("MILK", 2, 1.5), line("Eggs", 1, 3), line("eggs", 1, 3));
    expect(await stockOf(ana)).toEqual({ Milk: 3, Eggs: 2 });
    expect(Number(await one(ana.run(price, ["Milk"])))).toBe(1.5);
    const purchases = await ana.run("select total::int, item_count, source from purchases");
    expect(purchases).toEqual([{ total: 9, item_count: 3, source: "ticket" }]);
    expect(await count(ana, "purchase_lines")).toBe(3);
  });

  it("does not add to another family's item with the same name", async () => {
    await addItem(berta, bertaFamily, "Milk", 1);
    await importTicket(ana, anaFamily, line("Milk", 2));
    expect(await stockOf(berta)).toEqual({ Milk: 1 });
  });

  it("saves nothing when one line is wrong", async () => {
    await addItem(ana, anaFamily, "Milk", 1);
    await expect(
      importTicket(ana, anaFamily, line("Milk", 2), line("Bread", 1, 1, "unknown")),
    ).rejects.toThrow("category");
    expect(await stockOf(ana)).toEqual({ Milk: 1 });
    expect(await count(ana, "purchases")).toBe(0);
    await expect(importTicket(ana, anaFamily)).rejects.toThrow("ticket-empty");
  });
});

describe("remove_purchase", () => {
  const remove = (id: string, takeOutStock: boolean) =>
    ana.run("select remove_purchase($1, $2)", [id, takeOutStock]);

  it("takes out what was bought, adding up its lines, and keeps the items", async () => {
    await addItem(ana, anaFamily, "Milk", 5);
    const purchase = await importTicket(ana, anaFamily, line("Milk", 2), line("Milk", 1), line("Eggs", 1));
    await remove(purchase, true);
    expect(await stockOf(ana)).toEqual({ Milk: 5, Eggs: 0 });
    expect(await count(ana, "purchases")).toBe(0);
    expect(await count(ana, "purchase_lines")).toBe(0);
  });

  it("stops at zero when some of it is already used", async () => {
    const purchase = await importTicket(ana, anaFamily, line("Milk", 2));
    await ana.run("select change_stock((select id from pantry_items), -1)");
    await remove(purchase, true);
    expect(await stockOf(ana)).toEqual({ Milk: 0 });
  });

  it("leaves the stock alone unless the family asks", async () => {
    const purchase = await importTicket(ana, anaFamily, line("Milk", 2));
    await remove(purchase, false);
    expect(await stockOf(ana)).toEqual({ Milk: 2 });
  });

  it("does not take the stock out twice", async () => {
    await addItem(ana, anaFamily, "Milk", 5);
    const purchase = await importTicket(ana, anaFamily, line("Milk", 2));
    await remove(purchase, true);
    await expect(remove(purchase, true)).rejects.toThrow("purchase-not-found");
    expect(await stockOf(ana)).toEqual({ Milk: 5 });
  });

  it("still works after an item of the purchase was deleted", async () => {
    const purchase = await importTicket(ana, anaFamily, line("Milk", 2), line("Eggs", 1));
    await ana.run("delete from pantry_items where name = 'Eggs'");
    expect(await count(ana, "purchase_lines")).toBe(2);
    await remove(purchase, true);
    expect(await stockOf(ana)).toEqual({ Milk: 0 });
  });
});

describe("push subscriptions", () => {
  const save = ({ run }: Person, endpoint = "https://push.example/1") =>
    run("select save_push_subscription($1, 'key', 'secret')", [endpoint]);
  const joinAnaFamily = async (name: string) => {
    const person = await database.addPerson(`${name}@example.com`);
    await database.db.query("insert into family_members values ($1, $2, 'member')", [
      anaFamily,
      person.id,
    ]);
    return person;
  };
  const browsersOf = async (person: Person, family: string) =>
    (
      await person.run("select endpoint from family_push_subscriptions($1) order by 1", [family])
    ).map(({ endpoint }) => endpoint);

  it("are private to the person, even inside the family", async () => {
    const carla = await joinAnaFamily("carla");
    await save(ana);
    expect(await count(ana, "push_subscriptions")).toBe(1);
    expect(await count(carla, "push_subscriptions")).toBe(0);
  });

  it("move to the next adult who turns notifications on in the same browser", async () => {
    await save(ana);
    await save(berta);
    expect(await count(ana, "push_subscriptions")).toBe(0);
    expect(await count(berta, "push_subscriptions")).toBe(1);
  });

  it("can be reached for the whole family, but not by another one", async () => {
    const carla = await joinAnaFamily("carla");
    await save(ana, "ana-phone");
    await save(carla, "carla-phone");
    await save(berta, "berta-phone");
    expect(await browsersOf(ana, anaFamily)).toEqual(["ana-phone", "carla-phone"]);
    expect(await browsersOf(carla, anaFamily)).toEqual(["ana-phone", "carla-phone"]);
    expect(await browsersOf(berta, anaFamily)).toEqual([]);
  });

  it("are forgotten only inside the family", async () => {
    const carla = await joinAnaFamily("carla");
    await save(carla, "carla-phone");
    const forget = (person: Person, family: string) =>
      person.run("select forget_push_subscriptions($1, $2)", [family, ["carla-phone"]]);
    await forget(berta, anaFamily);
    await forget(berta, bertaFamily);
    expect(await count(carla, "push_subscriptions")).toBe(1);
    await forget(ana, anaFamily);
    expect(await count(carla, "push_subscriptions")).toBe(0);
  });
});

describe("allowed keys", () => {
  it("are the ones in packages/pantry", async () => {
    const keysIn = async (constraint: string) => {
      const definition = await one<string>(
        database.db
          .query<Record<string, unknown>>(
            "select pg_get_constraintdef(oid) from pg_constraint where conname = $1",
            [constraint],
          )
          .then(({ rows }) => rows),
      );
      return [...definition.matchAll(/'(\w+)'/g)].map(([, key]) => key).sort();
    };
    expect(await keysIn("pantry_items_category_check")).toEqual([...CATEGORIES].sort());
    expect(await keysIn("purchases_tag_check")).toEqual([...PURCHASE_TAGS].sort());
  });

  it("allow one active budget for each family", async () => {
    const start = `insert into budgets (family_group_id, amount, period, starts_on, ends_on)
      values ($1, 100, 'monthly', '2026-05-01', '2026-06-01')`;
    await ana.run(start, [anaFamily]);
    await expect(ana.run(start, [anaFamily])).rejects.toThrow("budgets_one_active");
    await berta.run(start, [bertaFamily]);
  });
});
