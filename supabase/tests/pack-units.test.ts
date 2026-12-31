import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

let database: Database; let ana: Person; let family: string;
beforeAll(async () => { database = await createDatabase(); });
beforeEach(async () => {
  await database.clear();
  ana = await database.addPerson("ana@example.com");
  family = await one(ana.run("select create_family_group('The Moons')"));
});

describe("pack units", () => {
  it("24 Huevos imports as one 24-piece pack, spend 3 eggs leaves 21, undo restores", async () => {
    const lines = JSON.stringify([{ name: "24 Huevos Frescos", category: "frescos", quantity: 1, unit_price: 3.6, pack_amount: 24, pack_measure: "piece" }]);
    await ana.run("select import_ticket($1, '2026-12-30', $2)", [family, lines]);
    const item = await one<{ id: string; stock: string; pack_amount: string; min_stock: string }>(
      ana.run("select jsonb_build_object('id', id, 'stock', stock, 'pack_amount', pack_amount, 'min_stock', min_stock) from pantry_items where name = '24 Huevos Frescos'"));
    expect(Number(item.stock)).toBe(1);
    expect(Number(item.pack_amount)).toBe(24);
    expect(Number(item.min_stock)).toBe(0.25); // warn at 6 eggs
    await ana.run("select change_stock($1, -3.0/24)", [item.id]);
    const left = await one<number>(ana.run("select (stock * pack_amount)::float from pantry_items where id = $1", [item.id]));
    expect(left).toBe(21);
    await ana.run("select change_stock($1, 3.0/24)", [item.id]);
    const back = await one<number>(ana.run("select (stock * pack_amount)::float from pantry_items where id = $1", [item.id]));
    expect(back).toBe(24);
  });
});
