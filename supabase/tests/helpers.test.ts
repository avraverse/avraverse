import { AREAS, ROLES } from "@avraverse/family";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

let database: Database;
let ana: Person;
let berta: Person;
let helper: Person;
let anaFamily: string;

const invite = (
  person: Person,
  { email = "helper@example.com", role = "helper", areas = ["kitchen"] as string[] } = {},
  family = anaFamily,
): Promise<string> =>
  one(
    person.run("select invite_to_family_group($1, $2, $3, $4)", [family, email, role, areas]),
  );
const accept = (person: Person, invitation: string) =>
  one<string>(person.run("select accept_invitation($1)", [invitation]));
const help = async (...areas: string[]) => accept(helper, await invite(ana, { areas }));
const count = (person: Person, table: string) =>
  one<number>(person.run(`select count(*)::int from ${table}`));
const itemNames = async (person: Person) =>
  (await person.run("select name from pantry_items order by name")).map(({ name }) => name);

beforeAll(async () => {
  database = await createDatabase();
});

beforeEach(async () => {
  await database.clear();
  ana = await database.addPerson("ana@example.com");
  berta = await database.addPerson("berta@example.com");
  helper = await database.addPerson("Helper@example.com", { allowed: false });
  anaFamily = await one(ana.run("select create_family_group('The Moons')"));
  await berta.run("select create_family_group('The Suns')");
});

describe("invitations", () => {
  it("let a second adult and a helper in, without being on the list", async () => {
    expect(await help("kitchen", "cleaning")).toBe(anaFamily);
    const adult = await database.addPerson("carla@example.com", { allowed: false });
    await accept(adult, await invite(ana, { email: " Carla@Example.com", role: "member", areas: [] }));
    expect(
      await ana.run("select email, role, helper_areas from family_people($1) order by email", [
        anaFamily,
      ]),
    ).toEqual([
      { email: "Helper@example.com", role: "helper", helper_areas: ["kitchen", "cleaning"] },
      { email: "ana@example.com", role: "owner", helper_areas: [] },
      { email: "carla@example.com", role: "member", helper_areas: [] },
    ]);
  });

  it("work once, and only for the invited and confirmed email", async () => {
    const invitation = await invite(ana);
    await expect(accept(berta, invitation)).rejects.toThrow("invitation-other-email");
    await database.db.query("update auth.users set email_confirmed_at = null where id = $1", [
      helper.id,
    ]);
    await expect(accept(helper, invitation)).rejects.toThrow("invitation-other-email");
    await database.db.query("update auth.users set email_confirmed_at = now()");
    await accept(helper, invitation);
    await expect(accept(helper, invitation)).rejects.toThrow("invitation-not-found");
  });

  it("stop working after 7 days", async () => {
    const invitation = await invite(ana);
    expect(
      await one(ana.run("select expires_at - created_at = interval '7 days' from invitations")),
    ).toBe(true);
    await database.db.exec("update invitations set expires_at = now()");
    await expect(accept(helper, invitation)).rejects.toThrow("invitation-not-found");
  });

  it("can be cancelled, and a new one replaces the old one", async () => {
    const first = await invite(ana);
    const second = await invite(ana, { areas: ["cleaning"] });
    await expect(accept(helper, first)).rejects.toThrow("invitation-not-found");
    await ana.run("delete from invitations");
    await expect(accept(helper, second)).rejects.toThrow("invitation-not-found");
  });

  it("come only from the owner", async () => {
    const adult = await database.addPerson("carla@example.com");
    await accept(adult, await invite(ana, { email: "carla@example.com", role: "member", areas: [] }));
    await help("kitchen");
    await invite(ana, { email: "dora@example.com" });
    for (const person of [adult, helper, berta]) {
      await expect(invite(person)).rejects.toThrow("not-the-owner");
      expect(await count(person, "invitations")).toBe(0);
      await person.run("delete from invitations");
    }
    expect(await count(ana, "invitations")).toBe(1);
    await expect(
      ana.run("update invitations set expires_at = now() + interval '1 year'"),
    ).rejects.toThrow("permission denied");
  });

  it("refuse someone who is in, another owner, and a role without its areas", async () => {
    await help("kitchen");
    await expect(invite(ana)).rejects.toThrow("already-in-the-family");
    const email = "dora@example.com";
    await expect(invite(ana, { email, role: "owner", areas: [] })).rejects.toThrow("check");
    await expect(invite(ana, { email, areas: [] })).rejects.toThrow("check");
    await expect(invite(ana, { email, areas: ["garden"] })).rejects.toThrow("check");
    await expect(invite(ana, { email, role: "member" })).rejects.toThrow("check");
  });
});

describe("a helper", () => {
  beforeEach(async () => {
    const lines = [
      ["Rice", "despensa"],
      ["Milk", "frescos"],
      ["Bleach", "limpieza"],
      ["Shampoo", "higiene"],
      ["Nappies", "bebe"],
      ["Syrup", "farmacia"],
    ].map(([name, category]) => ({ name, category, quantity: 2, unit_price: 3 }));
    await ana.run("select import_ticket($1, '2026-05-04', $2)", [anaFamily, JSON.stringify(lines)]);
  });

  it("sees only the products of their areas", async () => {
    await help("kitchen");
    expect(await itemNames(helper)).toEqual(["Milk", "Rice"]);
    await ana.run("update family_members set helper_areas = '{cleaning}' where role = 'helper'");
    expect(await itemNames(helper)).toEqual(["Bleach"]);
    await ana.run("update pantry_items set archived_at = now()");
    expect(await itemNames(helper)).toEqual([]);
  });

  it("never sees money, history, or the other people", async () => {
    await help("kitchen", "cleaning");
    await ana.run(
      `insert into budgets (family_group_id, amount, period, starts_on, ends_on)
       values ($1, 100, 'monthly', '2026-05-01', '2026-06-01')`,
      [anaFamily],
    );
    await ana.run(
      `insert into price_history (family_group_id, item_id, price)
       select family_group_id, id, 3 from pantry_items`,
    );
    const hidden = ["item_prices", "price_history", "purchases", "purchase_lines", "budgets", "stock_changes"];
    for (const table of hidden) {
      expect(await count(ana, table), table).toBeGreaterThan(0);
      expect(await count(helper, table), table).toBe(0);
    }
    expect(await helper.run("select user_id from family_members")).toEqual([
      { user_id: helper.id },
    ]);
    expect(await helper.run("select * from family_people($1)", [anaFamily])).toEqual([]);
    expect(await helper.run("select name from family_groups")).toEqual([{ name: "The Moons" }]);
  });

  it("can use a product of their areas, and nothing else", async () => {
    await help("kitchen");
    const idOf = (name: string) =>
      one<string>(ana.run("select id from pantry_items where name = $1", [name]));
    const use = (id: string) => helper.run("select stock from change_stock($1, -1)", [id]);
    expect(Number(await one(use(await idOf("Milk"))))).toBe(1);
    await expect(use(await idOf("Syrup"))).rejects.toThrow("item-not-found");

    await helper.run("update pantry_items set name = 'x', stock = 99");
    await helper.run("delete from pantry_items");
    await expect(
      helper.run(
        "insert into pantry_items (family_group_id, name, category) values ($1, 'x', 'frescos')",
        [anaFamily],
      ),
    ).rejects.toThrow("row-level security");
    await expect(
      helper.run("select import_ticket($1, '2026-05-04', $2)", [
        anaFamily,
        JSON.stringify([{ name: "x", category: "frescos", quantity: 1, unit_price: 1 }]),
      ]),
    ).rejects.toThrow("row-level security");
    expect(await count(ana, "pantry_items")).toBe(6);
  });

  it("cannot give themselves more areas or another role", async () => {
    await help("kitchen");
    await helper.run("update family_members set helper_areas = '{kitchen,cleaning}'");
    expect(await itemNames(helper)).toEqual(["Milk", "Rice"]);
    await expect(helper.run("update family_members set role = 'member'")).rejects.toThrow(
      "permission denied",
    );
  });

  it("loses everything when the owner removes them", async () => {
    await help("kitchen");
    await ana.run("delete from family_members where user_id = $1", [helper.id]);
    expect(await itemNames(helper)).toEqual([]);
    expect(await count(helper, "family_groups")).toBe(0);
  });

  it("can notify the adults, but gets no notifications and cannot turn theirs off", async () => {
    await help("kitchen");
    const save = ({ run }: Person, endpoint: string) =>
      run("select save_push_subscription($1, 'key', 'secret')", [endpoint]);
    await save(ana, "ana-phone");
    await save(helper, "helper-phone");
    const browsers = "select endpoint from family_push_subscriptions($1)";
    expect(await ana.run(browsers, [anaFamily])).toEqual([{ endpoint: "ana-phone" }]);
    // When a helper uses the last of something, the adults hear about it.
    expect(await helper.run(browsers, [anaFamily])).toEqual([{ endpoint: "ana-phone" }]);
    expect(await berta.run(browsers, [anaFamily])).toEqual([]);
    const forget = "select forget_push_subscriptions($1, '{ana-phone,helper-phone}')";
    await helper.run(forget, [anaFamily]);
    expect(await count(ana, "push_subscriptions")).toBe(1);
    await ana.run(forget, [anaFamily]);
    expect(await count(helper, "push_subscriptions")).toBe(1);
  });

  it("can start their own family and still help in this one", async () => {
    await help("kitchen");
    await database.db.exec("insert into private.allowed_emails values ('helper@example.com')");
    const own = await one<string>(helper.run("select create_family_group('Mine')"));
    expect(own).not.toBe(anaFamily);
    expect(await count(helper, "family_groups")).toBe(2);
    expect(await itemNames(helper)).toEqual(["Milk", "Rice"]);
  });
});

describe("people in the family", () => {
  it("can leave, but the owner cannot be removed", async () => {
    await help("kitchen");
    const adult = await database.addPerson("carla@example.com");
    await accept(adult, await invite(ana, { email: "carla@example.com", role: "member", areas: [] }));

    // An adult who is not the owner removes only themselves; the owner stays whoever asks.
    await adult.run("delete from family_members");
    expect(await count(ana, "family_members")).toBe(2);
    await helper.run("delete from family_members");
    await ana.run("delete from family_members");
    await berta.run("delete from family_members");
    expect(await ana.run("select role from family_members")).toEqual([{ role: "owner" }]);
  });
});

describe("allowed roles and areas", () => {
  it("are the ones in packages/family", async () => {
    const keysIn = async (constraint: string) => {
      const { rows } = await database.db.query<{ definition: string }>(
        "select pg_get_constraintdef(oid) as definition from pg_constraint where conname = $1",
        [constraint],
      );
      return [...(rows[0]?.definition ?? "").matchAll(/'(\w+)'/g)].map(([, key]) => key).sort();
    };
    expect(await keysIn("family_members_role_check")).toEqual([...ROLES].sort());
    expect(await keysIn("family_members_areas_known")).toEqual([...AREAS].sort());
  });
});
