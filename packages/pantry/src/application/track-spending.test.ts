import { describe, expect, it } from "vitest";
import type { Budget, Purchase, PurchaseLine } from "../domain";
import { anItem, FAMILY, inMemoryPorts } from "./in-memory-ports";
import {
  editManualExpense,
  getBudgetPurchases,
  getBudgetSummary,
  removePurchase,
  StockNotTakenOutError,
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

describe("removePurchase", () => {
  const line = (itemId: string | null, quantity: number): PurchaseLine => ({
    id: `line-${itemId}`,
    itemId,
    name: itemId ?? "unknown",
    quantity,
    unitPrice: 1,
    total: quantity,
  });
  const withBought = (...lines: PurchaseLine[]) => {
    const ports = inMemoryPorts({
      items: [anItem({ id: "milk", stock: 5 }), anItem({ id: "bread", stock: 1 })],
      purchases: [purchase("ticket", { source: "ticket" })],
    });
    ports.saved.bought.set("ticket", lines);
    return ports;
  };
  const stockOf = (ports: ReturnType<typeof withBought>) =>
    Object.fromEntries([...ports.stored.values()].map(({ id, stock }) => [id, stock]));
  const takeOutStock = { takeOutStock: true };

  it("keeps the stock unless the family asks to take it out", async () => {
    const ports = withBought(line("milk", 2));
    await removePurchase(ports, FAMILY, "ticket", { takeOutStock: false });
    expect(ports.purchased.has("ticket")).toBe(false);
    expect(stockOf(ports)).toEqual({ milk: 5, bread: 1 });
  });

  it("takes out only the amount that was bought, and keeps the item", async () => {
    const ports = withBought(line("milk", 2));
    await removePurchase(ports, FAMILY, "ticket", takeOutStock);
    expect(stockOf(ports)).toEqual({ milk: 3, bread: 1 });
  });

  it("adds up the lines of the same item", async () => {
    const ports = withBought(line("milk", 2), line("milk", 1));
    await removePurchase(ports, FAMILY, "ticket", takeOutStock);
    expect(stockOf(ports).milk).toBe(2);
  });

  it("stops at zero when the family already used some of it", async () => {
    const ports = withBought(line("bread", 3));
    await removePurchase(ports, FAMILY, "ticket", takeOutStock);
    expect(stockOf(ports).bread).toBe(0);
  });

  it("skips lines whose item is not in the pantry", async () => {
    const ports = withBought(line(null, 1), line("deleted", 1), line("milk", 1));
    await removePurchase(ports, FAMILY, "ticket", takeOutStock);
    expect(stockOf(ports)).toEqual({ milk: 4, bread: 1 });
  });

  it("names every item whose stock could not change", async () => {
    const ports = withBought(line("milk", 1), line("bread", 1));
    ports.failOn("items.updateStock");
    const error = await removePurchase(ports, FAMILY, "ticket", takeOutStock).catch((e) => e);
    expect(error).toBeInstanceOf(StockNotTakenOutError);
    expect(error.itemNames).toEqual(["milk", "bread"]);
  });

  it.each(["purchases.lines", "items.list"])("changes nothing when %s fails", async (method) => {
    const ports = withBought(line("milk", 1));
    ports.failOn(method);
    await expect(removePurchase(ports, FAMILY, "ticket", takeOutStock)).rejects.toThrow(method);
    expect(ports.purchased.has("ticket")).toBe(true);
    expect(stockOf(ports).milk).toBe(5);
  });

  it("does not take the stock out twice", async () => {
    const ports = withBought(line("milk", 2));
    await removePurchase(ports, FAMILY, "ticket", takeOutStock);
    await expect(removePurchase(ports, FAMILY, "ticket", takeOutStock)).rejects.toThrow(
      "purchase-not-found",
    );
    expect(stockOf(ports).milk).toBe(3);
  });
});
