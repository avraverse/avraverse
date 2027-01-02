import { describe, expect, it } from "vitest";
import { dedupeSampleTwins, monthResult, parseAmount, sanitizeAmount, shiftMonth, slug } from "./money";

describe("Avra Budget money logic (same tables as Pantry)", () => {
  it("slug keeps generic text only, strips digits", () => {
    expect(slug("Supermercado 1234")).toBe("supermercado");
    expect(slug("Saldo en cuenta")).toBe("saldo-en-cuenta");
  });
  it("amounts accept comma decimals and can be emptied", () => {
    expect(parseAmount("120,50")).toBe(120.5);
    expect(sanitizeAmount("0120")).toBe("0120");
    expect(sanitizeAmount("")).toBe("");
    expect(sanitizeAmount("1.2.3")).toBe("1.23");
  });
  it("drops English sample twins beside localized rows", () => {
    const rows = dedupeSampleTwins([
      { kind: "expense", section: "mandatory", category: "rent", plan: 1000, paid: 1000 },
      { kind: "expense", section: "mandatory", category: "alquiler", plan: 1300, paid: 1300 },
      { kind: "expense", section: "mandatory", category: "supermarket", plan: 485, paid: 62.98 },
      { kind: "expense", section: "mandatory", category: "supermercado", plan: 485, paid: 62.98 },
    ]);
    expect(rows.map((r) => r.category)).toEqual(["alquiler", "supermercado"]);
  });
  it("month result carries balance minus still-to-pay", () => {
    expect(monthResult([
      { kind: "balance", section: "balance", category: "saldo-en-cuenta", plan: 0, paid: 1251.61 },
      { kind: "expense", section: "mandatory", category: "supermercado", plan: 485, paid: 62.98 },
    ])).toBeCloseTo(829.59);
    expect(shiftMonth("2027-01", 1)).toBe("2027-02");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });
});
