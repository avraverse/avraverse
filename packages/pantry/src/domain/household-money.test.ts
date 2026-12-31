
import { describe, expect, it } from "vitest";
import {
  dueInMonth, entriesFromInstallment, entriesFromPlanRows, flexibilityFromPlanRows,
  installmentState, mergeMoneyEntries, scrubMoneyLabel, summarizeMoneyMonth,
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

describe("installments (cuotas)", () => {
  const plan = { slot: "financed-1", category: "financed" as const, totalCents: 120000,
    installmentCount: 12, paidCount: 5, monthlyCents: 10000, startMonth: "2026-09", dueDay: 5 };
  it("tracks remaining, end month, next due and early payoff", () => {
    expect(installmentState(plan)).toEqual({ remainingCount: 7, remainingCents: 70000,
      endMonth: "2027-08", nextDueMonth: "2027-02", earlyPayoffCents: 70000, done: false });
  });
  it("generates plan vs paid entries and due view", () => {
    const entries = entriesFromInstallment(plan);
    expect(entries).toHaveLength(12);
    expect(entries.filter((e) => e.paidCents > 0)).toHaveLength(5);
    expect(dueInMonth([plan], "2027-02")).toEqual([
      { slot: "financed-1", category: "financed", dueDay: 5, amountCents: 10000 }]);
    expect(dueInMonth([plan], "2026-09")).toEqual([]);
  });
  it("last installment absorbs rounding", () => {
    const odd = { ...plan, totalCents: 10000, installmentCount: 3, paidCount: 0, monthlyCents: 3333 };
    expect(entriesFromInstallment(odd).reduce((a, e) => a + e.planCents, 0)).toBe(10000);
  });
});

describe("flexibility from Excel rows", () => {
  it("multiple incomes stay separate generic slots; cuotas become a plan", () => {
    const { incomeSources, installments } = flexibilityFromPlanRows([
      { label: "Nómina Example", months: { "2027-01": [2000, 2000], "2027-02": [2000, null] } },
      { label: "Ingreso emprendimiento", months: { "2027-01": [300, 250], "2027-02": [450, null] } },
      { label: "Financiado ExampleBank", months: {
        "2026-11": [41.1, 41.1], "2026-12": [41.1, 41.1], "2027-01": [41.1, null] } },
    ]);
    expect(incomeSources).toEqual([
      { slot: "income-1", sourceKind: "salary", recurrence: "recurring" },
      { slot: "income-2", sourceKind: "other-income", recurrence: "variable" },
    ]);
    expect(installments).toHaveLength(1);
    expect(installments[0]).toMatchObject({ slot: "financed-1", installmentCount: 3,
      paidCount: 2, monthlyCents: 4110, startMonth: "2026-11" });
    expect(JSON.stringify({ incomeSources, installments })).not.toMatch(/Example/);
  });
});
