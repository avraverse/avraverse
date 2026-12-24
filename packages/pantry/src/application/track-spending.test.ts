import { describe, expect, it } from "vitest";
import type { Budget, Purchase } from "../domain";
import { anItem, FAMILY, inMemoryPorts } from "./in-memory-ports";
import {
  editManualExpense,
  getBudgetPurchases,
  getBudgetSummary,
} from "./track-spending";

const budget: Budget = {
  id: "may",
  amount: 100,
  period: "monthly",
  startDate: "2026-05-01",
  endDate: "2026-06-01",
  currency: "EUR",
};
const purchase = (id: string, change: Partial<Purchase> = {}): Purchase => ({
  id,
  storeName: null,
  total: 25,
  itemCount: 1,
  date: "2026-05-04",
  source: "manual",
  tag: "diaria",
  ...change,
});
const setUp = () =>
  inMemoryPorts({
    budget,
    items: [anItem({ id: "milk" }), anItem({ id: "bread" })],
    purchases: [
      purchase("by-hand"),
      purchase("ticket", { source: "ticket" }),
      purchase("april", { date: "2026-04-30" }),
    ],
  });

describe("getBudgetSummary", () => {
  it("counts only the purchases in the period", async () => {
    const summary = await getBudgetSummary(setUp(), FAMILY, new Date("2026-05-20T12:00:00Z"));
    expect(summary).toMatchObject({ spent: 50, remaining: 50, percentage: 50 });
  });

  it("is undefined when no budget covers today", async () => {
    const summary = await getBudgetSummary(setUp(), FAMILY, new Date("2026-07-01T12:00:00Z"));
    expect(summary).toBeUndefined();
  });
});

describe("getBudgetPurchases", () => {
  it("does not reach another family's budget", async () => {
    expect(await getBudgetPurchases(setUp(), FAMILY, "may")).toHaveLength(2);
    await expect(getBudgetPurchases(setUp(), "another-family", "may")).rejects.toThrow(
      "budget-not-found",
    );
  });
});

describe("editManualExpense", () => {
  const change = { storeName: "Corner shop", total: 9, date: "2026-05-05", tag: "mensual" } as const;

  it("changes an expense written by hand", async () => {
    const ports = setUp();
    await editManualExpense(ports.purchases, FAMILY, "by-hand", change);
    expect(ports.purchased.get("by-hand")).toMatchObject(change);
  });

  it("leaves a ticket as it was read", async () => {
    const ports = setUp();
    await expect(editManualExpense(ports.purchases, FAMILY, "ticket", change)).rejects.toThrow(
      "purchase-not-manual",
    );
    expect(ports.purchased.get("ticket")?.total).toBe(25);
  });

  it("does not reach another family's purchases", async () => {
    await expect(
      editManualExpense(setUp().purchases, "another-family", "by-hand", change),
    ).rejects.toThrow("purchase-not-found");
  });
});
