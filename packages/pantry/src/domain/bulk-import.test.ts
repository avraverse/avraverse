import { describe, expect, it } from "vitest";
import {
  markDuplicates,
  parseAmount,
  parseBulkCsv,
  receiptFingerprint,
  textFromEml,
} from "./bulk-import";

const defaults = { sourceName: "a.csv", purchasedOn: "2026-12-31" };

describe("parseBulkCsv", () => {
  it("reads Spanish headers, semicolons and decimal commas, grouping by store+date", () => {
    const receipts = parseBulkCsv(
      [
        "producto;cantidad;precio;categoria;unidad;fecha;tienda",
        "Leche entera;2;1,15;frescos;ud;30/12/2026;Mercadona",
        "Arroz;1;0,95;despensa;kg;30/12/2026;Mercadona",
        "Jabón;1;2,50;higiene;ud;29/12/2026;Aldi",
      ].join("\n"),
      defaults,
    );
    expect(receipts).toHaveLength(2);
    expect(receipts[0]!).toMatchObject({ store: "Mercadona", purchasedOn: "2026-12-30" });
    expect(receipts[0]!.lines[0]).toMatchObject({ name: "Leche entera", qty: 2, price: 1.15, category: "frescos" });
    expect(receipts[1]!.store).toBe("Aldi");
  });

  it("reads English headers and keeps bad rows as errors", () => {
    const receipt = parseBulkCsv(
      [
        "name,qty,price,category",
        "Eggs,1,2.40,fresh",
        ",1,1.00,pantry",
        "Milk,zero,1.00,fresh",
        "Soap,1,-2,hygiene",
        "Mystery,1,1.00,spaceship",
      ].join("\n"),
      defaults,
    )[0]!;
    expect(receipt.lines).toHaveLength(1);
    expect(receipt.errors.map((e) => e.reason)).toEqual([
      "missing-name",
      "bad-quantity",
      "bad-price",
      "unknown-category",
    ]);
  });

  it("works without a header row", () => {
    const receipt = parseBulkCsv("Pan;1;0,80", defaults)[0]!;
    expect(receipt.lines[0]).toMatchObject({ name: "Pan", qty: 1, price: 0.8 });
  });
});

describe("fingerprint + duplicates", () => {
  it("same receipt twice is a duplicate, order does not matter", () => {
    const csv = "name,qty,price\nEggs,1,2.40\nMilk,2,1.10";
    const shuffled = "name,qty,price\nMilk,2,1.10\nEggs,1,2.40";
    const a = parseBulkCsv(csv, defaults)[0]!;
    const b = parseBulkCsv(shuffled, { ...defaults, sourceName: "b.csv" })[0]!;
    expect(a.fingerprint).toBe(b.fingerprint);
    const marked = markDuplicates([a, b]);
    expect(marked[0]!.duplicateOf).toBeUndefined();
    expect(marked[1]!.duplicateOf).toBe("a.csv");
  });

  it("different date, different fingerprint", () => {
    const lines = [{ name: "Eggs", qty: 1, price: 2.4, category: "frescos" as const, unit: "ud" }];
    expect(
      receiptFingerprint({ store: "Mercadona", purchasedOn: "2026-12-30", lines }),
    ).not.toBe(receiptFingerprint({ store: "Mercadona", purchasedOn: "2026-12-29", lines }));
  });
});

describe("helpers", () => {
  it("parseAmount handles es/en formats", () => {
    expect(parseAmount("1.234,56")).toBe(1234.56);
    expect(parseAmount("€2,37")).toBe(2.37);
    expect(parseAmount("1.5")).toBe(1.5);
    expect(parseAmount("abc")).toBeNaN();
  });

  it("textFromEml strips headers and html", () => {
    const eml = "Subject: Ticket\r\nContent-Type: text/html\r\n\r\n<p>Leche 1,15</p><p>Pan 0,80</p>";
    expect(textFromEml(eml)).toContain("Leche 1,15");
    expect(textFromEml(eml)).not.toContain("Subject");
  });
});
