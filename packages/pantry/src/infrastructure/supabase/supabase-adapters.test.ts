import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { StorageError } from "../../application";
import { itemDetails, PantryError } from "../../domain";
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
const itemRow = {
  id: "milk",
  name: "Milk",
  brand: null,
  category: "frescos",
  unit: "L",
  stock: "2.5",
  min_stock: 1,
  item_prices: [{ price: "1.50" }],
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
    const { client, calls } = supabaseWith({ data: [itemRow] });
    const [milk] = await new SupabasePantryItemRepository(client).list("family");
    expect(milk).toMatchObject({ id: "milk", stock: 2.5, minStock: 1, price: 1.5, unit: "L" });
    expect(calls).toContainEqual(["eq", "family_group_id", "family"]);
  });

  it("leaves out the archived items", async () => {
    const { client, calls } = supabaseWith({ data: [] }, {});
    const items = new SupabasePantryItemRepository(client);
    await items.list("family");
    await items.find("family", "milk");
    expect(calls.filter(([method]) => method === "is")).toEqual([
      ["is", "archived_at", null],
      ["is", "archived_at", null],
    ]);
  });

  it("finds nothing when the id is not one", async () => {
    const { client } = supabaseWith(failure);
    expect(await new SupabasePantryItemRepository(client).find("family", "milk")).toBeUndefined();
  });

  it("adds an item to the family, with its price, and returns its id", async () => {
    const { client, calls } = supabaseWith({ data: { id: "milk" } });
    const items = new SupabasePantryItemRepository(client);
    expect(await items.add("family", { ...details, barcode: "123" })).toBe("milk");
    const inserted = calls.find(([method]) => method === "insert")?.[1];
    expect(inserted).toMatchObject({ family_group_id: "family", stock: 2, barcode: "123" });
    expect(inserted).not.toHaveProperty("price");
    expect(calls).toContainEqual([
      "upsert",
      { item_id: "milk", family_group_id: "family", price: 1.5 },
      { onConflict: "item_id" },
    ]);
  });

  it("does not leave half an item when its price cannot be saved", async () => {
    const { client, calls } = supabaseWith({ data: { id: "milk" } }, failure);
    const items = new SupabasePantryItemRepository(client);
    await expect(items.add("family", { ...details, barcode: null })).rejects.toThrow(StorageError);
    expect(calls).toContainEqual(["delete"]);
    expect(calls).toContainEqual(["in", "id", ["milk"]]);
  });

  it.each<[string, (items: SupabasePantryItemRepository) => Promise<unknown>]>([
    ["update", (items) => items.update("family", "milk", details)],
    ["archive", (items) => items.archive("family", "milk")],
    ["remove", (items) => items.remove("family", ["milk"])],
  ])("%s stays inside the family and reports a failure", async (_, change) => {
    const { client, calls } = supabaseWith();
    await change(new SupabasePantryItemRepository(client));
    expect(calls).toContainEqual(["eq", "family_group_id", "family"]);
    const failing = new SupabasePantryItemRepository(supabaseWith(failure).client);
    await expect(change(failing)).rejects.toThrow(new StorageError("permission denied"));
  });

  it("changes the stock in one call and says how much is left", async () => {
    const { client, calls } = supabaseWith({ data: itemRow });
    const items = new SupabasePantryItemRepository(client);
    expect(await items.changeStock("milk", -1)).toEqual({
      name: "Milk",
      unit: "L",
      stock: 2.5,
      minStock: 1,
    });
    expect(calls).toEqual([["rpc", "change_stock", { p_item_id: "milk", p_quantity: -1 }]]);
  });

  it.each(["item-not-found", "out-of-stock"] as const)(
    "turns the database's %s into a pantry error",
    async (code) => {
      const { client } = supabaseWith({ error: { message: code } });
      const items = new SupabasePantryItemRepository(client);
      await expect(items.changeStock("milk", -1)).rejects.toThrow(new PantryError(code));
    },
  );
});

describe("SupabaseStockHistory", () => {
  it("reads consumption only, from a date on when it is given", async () => {
    const row = { item_id: "milk", quantity: "2", changed_at: "2026-05-04" };
    const { client, calls } = supabaseWith({ data: [row] }, { data: [] });
    const history = new SupabaseStockHistory(client);
    expect(await history.consumptions(["milk"], new Date("2026-05-01T00:00:00Z"))).toEqual([
      { itemId: "milk", quantity: 2, date: "2026-05-04" },
    ]);
    expect(calls).toContainEqual(["eq", "kind", "consumed"]);
    expect(calls).toContainEqual(["gte", "changed_at", "2026-05-01T00:00:00.000Z"]);
    await history.consumptions(["milk"]);
    expect(calls.filter(([method]) => method === "gte")).toHaveLength(1);
  });

  it("counts the family's consumption without reading the rows", async () => {
    const { client, calls } = supabaseWith({ count: 7 });
    expect(await new SupabaseStockHistory(client).countConsumptions("family", new Date())).toBe(7);
    expect(calls).toContainEqual(["eq", "family_group_id", "family"]);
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
      ["insert", expect.objectContaining({ is_active: true, ends_on: "2026-06-01" })],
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
    total: "12.30",
    item_count: 2,
    purchased_on: "2026-05-04",
    source: "ticket",
    tag: null,
  };

  it("reads a scanned purchase as a ticket", async () => {
    const { client } = supabaseWith({ data: [purchaseRow] });
    const purchases = new SupabasePurchaseRepository(client);
    const [purchase] = await purchases.listBetween("family", "2026-05-01", "2026-06-01");
    expect(purchase).toMatchObject({ source: "ticket", total: 12.3, date: "2026-05-04" });
  });

  it("sends a ticket in one call, so that it is saved whole or not at all", async () => {
    const { client, calls } = supabaseWith({ data: "purchase" });
    const line = { name: "Milk", qty: 2, price: 1.5, category: "frescos" } as const;
    await new SupabasePurchaseRepository(client).importTicket("family", "2026-05-04", [line]);
    expect(calls).toEqual([
      [
        "rpc",
        "import_ticket",
        {
          p_family_group_id: "family",
          p_purchased_on: "2026-05-04",
          p_lines: [{ name: "Milk", category: "frescos", quantity: 2, unit_price: 1.5, pack_amount: null, pack_measure: null }],
        },
      ],
    ]);
  });

  it("tells a purchase that is already gone from a storage failure", async () => {
    const gone = { error: { message: "purchase-not-found" } };
    const purchases = new SupabasePurchaseRepository(supabaseWith(gone, failure).client);
    const options = { takeOutStock: true };
    await expect(purchases.remove("purchase", options)).rejects.toThrow(
      new PantryError("purchase-not-found"),
    );
    await expect(purchases.remove("purchase", options)).rejects.toThrow(StorageError);
  });
});
