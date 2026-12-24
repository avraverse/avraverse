import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { StorageError } from "../../application";
import { itemDetails } from "../../domain";
import { SupabaseBudgetRepository } from "./supabase-budget-repository";
import { SupabasePantryItemRepository } from "./supabase-pantry-item-repository";
import { SupabasePriceHistory } from "./supabase-price-history";
import { SupabasePurchaseRepository } from "./supabase-purchase-repository";
import { SupabaseStockHistory } from "./supabase-stock-history";

type Answer = { data?: unknown; count?: number; error?: { message: string } | null };

/**
 * A Supabase client that gives these answers in order and writes down every call.
 * Row level security needs a real database, so it is not tested here.
 */
const supabaseWith = (...answers: Answer[]) => {
  const calls: [method: string, ...args: unknown[]][] = [];
  const next = () => ({ data: null, error: null, ...answers.shift() });
  const query: unknown = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === "then"
          ? (resolve: (answer: unknown) => void) => resolve(next())
          : (...args: unknown[]) => {
              calls.push([method, ...args]);
              return query;
            },
    },
  );
  const client = {
    from: (...args: unknown[]) => {
      calls.push(["from", ...args]);
      return query;
    },
    rpc: async (...args: unknown[]) => {
      calls.push(["rpc", ...args]);
      return next();
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
};

const failure: Answer = { error: { message: "permission denied" } };
const productRow = {
  id: "milk",
  name: "Milk",
  brand: null,
  category: "frescos",
  unit: "L",
  current_stock: "2.5",
  min_stock: 1,
  price: "1.50",
  barcode: null,
  expires_at: null,
  created_at: "2026-05-01T00:00:00Z",
};
const details = itemDetails({
  name: "Milk",
  category: "frescos",
  brand: null,
  unit: "L",
  stock: 2,
  minStock: 1,
  price: 1.5,
  expiresAt: null,
});

describe("SupabasePantryItemRepository", () => {
  it("reads the family's items, with numbers that arrive as text", async () => {
    const { client, calls } = supabaseWith({ data: [productRow] });
    const [milk] = await new SupabasePantryItemRepository(client).list("family");
    expect(milk).toMatchObject({ id: "milk", stock: 2.5, minStock: 1, price: 1.5, unit: "L" });
    expect(calls).toContainEqual(["eq", "household_id", "family"]);
  });

  it("finds nothing when Supabase answers that there is no row", async () => {
    const { client } = supabaseWith(failure);
    expect(await new SupabasePantryItemRepository(client).find("family", "milk")).toBeUndefined();
  });

  it("adds an item to the family and returns its id", async () => {
    const { client, calls } = supabaseWith({ data: { id: "milk" } });
    const items = new SupabasePantryItemRepository(client);
    expect(await items.add("family", { ...details, barcode: "123" })).toBe("milk");
    expect(calls).toContainEqual([
      "insert",
      expect.objectContaining({ household_id: "family", current_stock: 2, barcode: "123" }),
    ]);
  });

  it.each<[string, (items: SupabasePantryItemRepository) => Promise<unknown>]>([
    ["update", (items) => items.update("family", "milk", details)],
    ["updateStock", (items) => items.updateStock("family", "milk", 3)],
    ["remove", (items) => items.remove("family", ["milk"])],
  ])("%s stays inside the family and reports a failure", async (_, change) => {
    const { client, calls } = supabaseWith({}, failure);
    const items = new SupabasePantryItemRepository(client);
    await change(items);
    expect(calls).toContainEqual(["eq", "household_id", "family"]);
    await expect(change(items)).rejects.toThrow(new StorageError("permission denied"));
  });

  it("changes the price with the stock only when there is one", async () => {
    const { client, calls } = supabaseWith();
    const items = new SupabasePantryItemRepository(client);
    await items.updateStock("family", "milk", 3);
    await items.updateStock("family", "milk", 4, 2);
    expect(calls.filter(([method]) => method === "update")).toEqual([
      ["update", { current_stock: 3 }],
      ["update", { current_stock: 4, price: 2 }],
    ]);
  });
});

describe("SupabaseStockHistory", () => {
  it("tells consumption from restocking by the type", async () => {
    const { client, calls } = supabaseWith();
    const history = new SupabaseStockHistory(client);
    await history.recordConsumption("milk", 1);
    await history.recordRestock("milk", 2);
    expect(calls.filter(([method]) => method === "insert")).toEqual([
      ["insert", { product_id: "milk", qty: 1, type: null }],
      ["insert", { product_id: "milk", qty: 2, type: "restock" }],
    ]);
  });

  it("reads consumption only, from a date on when it is given", async () => {
    const row = { product_id: "milk", qty: 2, date: "2026-05-04" };
    const { client, calls } = supabaseWith({ data: [row] }, { data: [] });
    const history = new SupabaseStockHistory(client);
    expect(await history.consumptions(["milk"], new Date("2026-05-01T00:00:00Z"))).toEqual([
      { itemId: "milk", quantity: 2, date: "2026-05-04" },
    ]);
    expect(calls).toContainEqual(["is", "type", null]);
    expect(calls).toContainEqual(["gte", "date", "2026-05-01T00:00:00.000Z"]);
    await history.consumptions(["milk"]);
    expect(calls.filter(([method]) => method === "gte")).toHaveLength(1);
  });

  it("counts without reading the rows", async () => {
    const { client } = supabaseWith({ count: 7 });
    expect(await new SupabaseStockHistory(client).countConsumptions(new Date())).toBe(7);
  });
});

describe("SupabasePriceHistory", () => {
  it("reads the last prices", async () => {
    const row = { id: "price", price: "1.50", recorded_at: "2026-05-04T00:00:00Z" };
    const { client } = supabaseWith({ data: [row] });
    expect(await new SupabasePriceHistory(client).latest("milk", 10)).toEqual([
      { id: "price", price: 1.5, recordedAt: "2026-05-04T00:00:00Z" },
    ]);
  });
});

describe("SupabaseBudgetRepository", () => {
  const plan = {
    amount: 200,
    period: "monthly",
    startDate: "2026-05-01",
    endDate: "2026-06-01",
    currency: "EUR",
  } as const;

  it("turns the old budget off before it starts the new one", async () => {
    const { client, calls } = supabaseWith({}, { data: { id: "may" } });
    expect(await new SupabaseBudgetRepository(client).start("family", plan)).toBe("may");
    const changes = calls.filter(([method]) => method === "update" || method === "insert");
    expect(changes).toEqual([
      ["update", { is_active: false }],
      ["insert", expect.objectContaining({ is_active: true, end_date: "2026-06-01" })],
    ]);
  });

  it("does not start a second active budget when the old one stays on", async () => {
    const { client, calls } = supabaseWith(failure);
    await expect(new SupabaseBudgetRepository(client).start("family", plan)).rejects.toThrow(
      StorageError,
    );
    expect(calls.some(([method]) => method === "insert")).toBe(false);
  });
});

describe("SupabasePurchaseRepository", () => {
  const purchaseRow = {
    id: "purchase",
    store_name: null,
    total_amount: "12.30",
    item_count: 2,
    transaction_date: "2026-05-04",
    source: "ocr",
    tag: null,
  };

  it("reads a scanned purchase as a ticket", async () => {
    const { client } = supabaseWith({ data: [purchaseRow] });
    const purchases = new SupabasePurchaseRepository(client);
    const [purchase] = await purchases.listBetween("family", "2026-05-01", "2026-06-01");
    expect(purchase).toMatchObject({ source: "ticket", total: 12.3, date: "2026-05-04" });
  });

  it("saves the lines of a ticket under its purchase", async () => {
    const { client, calls } = supabaseWith({ data: { id: "purchase" } });
    const line = { itemId: "milk", name: "Milk", quantity: 2, unitPrice: 1.5, total: 3 };
    await new SupabasePurchaseRepository(client).addTicket("family", 3, [line]);
    expect(calls).toContainEqual([
      "insert",
      [expect.objectContaining({ transaction_id: "purchase", product_id: "milk", line_total: 3 })],
    ]);
  });

  it("tells a purchase that is already gone from a storage failure", async () => {
    const gone = { error: { message: "Transaction not found or not authorized" } };
    const purchases = new SupabasePurchaseRepository(supabaseWith(gone, failure).client);
    await expect(purchases.remove("purchase")).rejects.toThrow("purchase-not-found");
    await expect(purchases.remove("purchase")).rejects.toThrow(StorageError);
  });

  it("leaves out the lines that are not in the pantry", async () => {
    const { client } = supabaseWith({ data: [{ product_id: null }, { product_id: "milk" }] });
    expect(await new SupabasePurchaseRepository(client).itemIds("purchase")).toEqual(["milk"]);
  });
});
