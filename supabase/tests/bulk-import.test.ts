import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database, one, type Person } from "./database";

let database: Database;
let ana: Person;
let family: string;

const receipt = (fingerprint: string, name: string, quantity = 1) => ({
  fingerprint,
  store: "Mercadona",
  purchased_on: "2026-12-30",
  lines: [{ name, quantity, unit_price: 1.5, category: "despensa" }],
});
const importBatch = (receipts: object[]) =>
  one<{ imported: number; skipped: number; lines: number; batch_id: string }>(
    ana.run("select import_ticket_batch($1, $2)", [family, JSON.stringify(receipts)]),
  );
const stock = (name: string) =>
  one<number>(ana.run("select coalesce((select stock from pantry_items where name = $1), 0)::int", [name]));

beforeAll(async () => {
  database = await createDatabase();
});
beforeEach(async () => {
  await database.clear();
  ana = await database.addPerson("ana@example.com");
  family = await one(ana.run("select create_family_group('The Moons')"));
});

describe("import_ticket_batch", () => {
  it("imports new receipts, skips known fingerprints on re-import", async () => {
    const first = await importBatch([receipt("fp-1", "Arroz", 2), receipt("fp-2", "Leche")]);
    expect(first).toMatchObject({ imported: 2, skipped: 0, lines: 2 });
    expect(await stock("Arroz")).toBe(2);

    const again = await importBatch([receipt("fp-1", "Arroz", 2), receipt("fp-3", "Pan")]);
    expect(again).toMatchObject({ imported: 1, skipped: 1 });
    expect(await stock("Arroz")).toBe(2);
    expect(await stock("Pan")).toBe(1);
  });

  it("undo removes stock and forgets fingerprints", async () => {
    const batch = await importBatch([receipt("fp-1", "Arroz", 3)]);
    const removed = await one<number>(ana.run("select undo_import_batch($1)", [batch.batch_id]));
    expect(removed).toBe(1);
    expect(await stock("Arroz")).toBe(0);
    const again = await importBatch([receipt("fp-1", "Arroz", 3)]);
    expect(again.imported).toBe(1);
  });
});
