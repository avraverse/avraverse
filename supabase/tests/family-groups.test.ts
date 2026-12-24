import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

const COUNT = "select count(*)::int from";

describe("family groups", () => {
  let database: Database;
  let ana: Person;
  let berta: Person;
  let anaFamily: string;

  beforeAll(async () => {
    database = await createDatabase();
    ana = await database.addPerson("Ana@example.com");
    berta = await database.addPerson("berta@example.com");
    anaFamily = await one(ana.run("select create_family_group(' The Moons ')"));
    await berta.run("select create_family_group('The Suns')");
  });

  it("makes the person who creates it the owner", async () => {
    expect(await ana.run("select name from family_groups")).toEqual([{ name: "The Moons" }]);
    expect(await ana.run("select user_id, role from family_members")).toEqual([
      { user_id: ana.id, role: "owner" },
    ]);
  });

  it("gives the same one back after a double tap", async () => {
    expect(await one(ana.run("select create_family_group('Again')"))).toBe(anaFamily);
    expect(await one(ana.run(`${COUNT} family_groups`))).toBe(1);
  });

  it("is only for people on the list, with a confirmed email", async () => {
    const stranger = await database.addPerson("stranger@example.com", { allowed: false });
    const unconfirmed = await database.addPerson("new@example.com", { confirmed: false });
    for (const { run } of [stranger, unconfirmed]) {
      await expect(run("select create_family_group('Mine')")).rejects.toThrow("email-not-allowed");
    }
  });

  it("cannot be joined, renamed or left behind the app's back", async () => {
    const denied = "permission denied";
    const join = "insert into family_members values ($1, $2, 'owner')";
    await expect(berta.run(join, [anaFamily, berta.id])).rejects.toThrow(denied);
    await expect(berta.run("update family_groups set name = 'x'")).rejects.toThrow(denied);
    await expect(berta.run("update family_members set role = 'owner'")).rejects.toThrow(denied);
    await expect(berta.run("select * from private.allowed_emails")).rejects.toThrow(denied);
  });

  it("shows a second adult the same family", async () => {
    const carla = await database.addPerson("carla@example.com");
    await database.db.query("insert into family_members values ($1, $2, 'member')", [
      anaFamily,
      carla.id,
    ]);
    expect(await one(carla.run("select name from family_groups"))).toBe("The Moons");
    expect(await one(carla.run(`${COUNT} family_members`))).toBe(2);
    expect(await one(berta.run(`${COUNT} family_members`))).toBe(1);
  });
});

describe("the whole database", () => {
  let db: Database["db"];
  beforeAll(async () => {
    ({ db } = await createDatabase());
  });

  it("has row level security on every table", async () => {
    const { rows } = await db.query(
      `select relname from pg_class join pg_namespace n on n.oid = relnamespace
       where nspname in ('public', 'private') and relkind = 'r' and not relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });

  it("gives nothing to someone who is not signed in", async () => {
    const tables = await db.query(
      `select relname from pg_class join pg_namespace n on n.oid = relnamespace
       where nspname in ('public', 'private') and relkind = 'r'
         and has_table_privilege('anon', pg_class.oid, 'select, insert, update, delete')`,
    );
    const functions = await db.query(
      `select proname from pg_proc join pg_namespace n on n.oid = pronamespace
       where nspname in ('public', 'private') and has_function_privilege('anon', pg_proc.oid, 'execute')`,
    );
    expect([tables.rows, functions.rows]).toEqual([[], []]);
  });

  it("keeps functions with extra rights out of the API", async () => {
    const { rows } = await db.query(
      `select proname from pg_proc join pg_namespace n on n.oid = pronamespace
       where nspname = 'public' and prosecdef`,
    );
    expect(rows).toEqual([]);
  });
});
