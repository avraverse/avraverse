
import { describe, expect, it } from "vitest";
import {
  entriesFromPlanRows, mergeMoneyEntries, scrubMoneyLabel, summarizeMoneyMonth,
} from "./household-money";

describe("scrubMoneyLabel", () => {
  it("discards names, card digits and bank names", () => {
    expect(scrubMoneyLabel("TC Example 1234 - SomeBank")).toEqual({ category: "card", kind: "expense" });
    expect(scrubMoneyLabel("Para Example")).toEqual({ category: "personal", kind: "expense" });
    expect(scrubMoneyLabel("Préstamo SomeBank")).toEqual({ category: "loan", kind: "expense" });
    expect(scrubMoneyLabel("Nómina")).toEqual({ category: "salary", kind: "income" });
  });
});

describe("household money import", () => {
  const rows = [
    { label: "Nómina", months: { "2027-01": [3000, 3000] as [number, number] } },
    { label: "Alquiler", months: { "2027-01": [1000, 1000] as [number, number] } },
    { label: "Supermercado", months: { "2027-01": [485, 62.98] as [number, number] } },
    { label: "TC Example 1234", months: { "2027-01": [50, 0] as [number, number] } },
    { label: "TC Other 5678", months: { "2027-01": [60, 60] as [number, number] } },
    { label: "Lo que hay hoy en la cuenta", months: { "2027-01": [null, 1251.61] as [null, number] } },
  ];
  it("stores only generic labels and keeps card rows as separate slots", () => {
    const entries = entriesFromPlanRows(rows);
    expect(JSON.stringify(entries)).not.toMatch(/Example|1234|5678|Nómina/);
    expect(entries.filter((e) => e.category === "card")).toHaveLength(2);
  });
  it("summarizes ins, outs, still-to-pay and free balance without double-counting Pantry", () => {
    const s = summarizeMoneyMonth(entriesFromPlanRows(rows), "2027-01", 6298);
    expect(s.incomePaidCents).toBe(300000);
    expect(s.expensePlanCents).toBe(159500);
    expect(s.stillToPayCents).toBe(47202);
    expect(s.freeCents).toBe(125161 - 47202);
    expect(s.pantrySpendAlreadyCountedCents).toBe(6298);
  });
  it("re-import updates instead of duplicating", () => {
    const first = entriesFromPlanRows(rows);
    const again = entriesFromPlanRows(rows.map((r) => ({ ...r })));
    expect(mergeMoneyEntries(first, again)).toHaveLength(first.length);
  });
});
