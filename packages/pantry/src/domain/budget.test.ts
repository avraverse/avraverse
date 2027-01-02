import { describe, expect, it } from "vitest";
import { type Budget, planBudget, summarizeBudget } from "./budget";
import type { Purchase } from "./purchase";

const input = { amount: 200, period: "monthly", startDate: "2026-05-01", currency: "EUR" };

describe("planBudget", () => {
  it.each([
    ["monthly", "2026-05-01", "2026-06-01"],
    ["monthly", "2026-12-01", "2027-01-01"],
    ["biweekly", "2026-05-04", "2026-05-18"],
    // Spain changes its clocks inside these two periods.
    ["monthly", "2026-03-01", "2026-04-01"],
    ["biweekly", "2026-10-20", "2026-11-03"],
  ])("ends a %s budget that starts on %s on %s", (period, startDate, endDate) => {
    expect(planBudget({ ...input, period, startDate }).endDate).toBe(endDate);
  });

  it.each([
    [{ amount: 0 }, "amount-not-positive"],
    [{ amount: Number.NaN }, "amount-not-positive"],
    [{ period: "weekly" }, "period-unknown"],
    [{ startDate: "1 May" }, "start-date-invalid"],
    [{ startDate: "2026-13-45" }, "start-date-invalid"],
    // GBP is a supported currency since the 9-currency widening; XXX is not.
    [{ currency: "XXX" }, "currency-unknown"],
  ])("rejects %o", (change, code) => {
    expect(() => planBudget({ ...input, ...change })).toThrow(code);
  });
});

describe("summarizeBudget", () => {
  const budget: Budget = {
    id: "budget",
    amount: 200,
    period: "monthly",
    startDate: "2026-05-01",
    endDate: "2026-06-01",
    currency: "EUR",
  };
  const purchase = (total: number, source: Purchase["source"]): Purchase => ({
    id: "purchase",
    storeName: null,
    total,
    itemCount: 1,
    date: "2026-05-04",
    source,
    tag: null,
  });

  it("adds up what was spent, by hand and on tickets", () => {
    const summary = summarizeBudget(budget, [purchase(100, "ticket"), purchase(50, "manual")]);
    expect(summary).toMatchObject({
      spent: 150,
      remaining: 50,
      percentage: 75,
      spentByHand: 50,
      spentOnTickets: 100,
    });
  });

  it("stops at 100% when the family spends more than planned", () => {
    const summary = summarizeBudget(budget, [purchase(250, "ticket")]);
    expect(summary).toMatchObject({ percentage: 100, remaining: -50 });
  });
});
