import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { StorageError } from "../../application";
import { ShoppingError } from "../../domain";
import { SupabaseBaseListRepository } from "./supabase-base-list-repository";
import { SupabaseRestockHistory } from "./supabase-restock-history";
import { SupabaseShoppingListRepository } from "./supabase-shopping-list-repository";

type Answer = { data?: unknown; error?: { message: string } };

/** A Supabase client that gives these answers in order and writes down every call. */
const supabaseWith = (...answers: Answer[]) => {
  const calls: [method: string, ...args: unknown[]][] = [];
  const query: unknown = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === "then"
          ? (resolve: (value: unknown) => void) =>
              resolve({ data: null, error: null, ...answers.shift() })
          : (...args: unknown[]) => {
              calls.push([method, ...args]);
              return query;
            },
    },
  );
  return { client: query as SupabaseClient, calls };
};

describe("SupabaseShoppingListRepository", () => {
  it("reads the list, with numbers as numbers", async () => {
    const row = {
      id: "line",
      item_id: null,
      name: "Milk",
      category: "frescos",
      unit: "L",
      quantity: "2.5",
      ticked_at: "2026-12-24T10:00:00Z",
    };
    const { client } = supabaseWith({ data: [row] });
    expect(await new SupabaseShoppingListRepository(client).list("moons")).toEqual([
      {
        id: "line",
        pantryItemId: null,
        name: "Milk",
        category: "frescos",
        unit: "L",
        quantity: 2.5,
        ticked: true,
      },
    ]);
  });

  it("adds with the names that the database function reads", async () => {
    const { client, calls } = supabaseWith({});
    const item = { pantryItemId: "milk", name: "Milk", category: "frescos", unit: null, quantity: 1 };
    await new SupabaseShoppingListRepository(client).add("moons", [item]);
    const { pantryItemId, ...rest } = item;
    expect(calls).toEqual([
      [
        "rpc",
        "add_to_shopping_list",
        { p_family_group_id: "moons", p_lines: [{ ...rest, item_id: pantryItemId }] },
      ],
    ]);
  });

  it("tells a broken rule from a storage failure", async () => {
    const finish = (message: string) =>
      new SupabaseShoppingListRepository(supabaseWith({ error: { message } }).client).finish(
        "moons",
        { addToStock: true },
      );
    await expect(finish("nothing-ticked")).rejects.toThrow(new ShoppingError("nothing-ticked"));
    await expect(finish("connection lost")).rejects.toThrow(new StorageError("connection lost"));
  });
});

describe("SupabaseBaseListRepository", () => {
  it("reads each product with its stock", async () => {
    const { client, calls } = supabaseWith({
      data: [
        {
          item_id: "rice",
          quantity: "3",
          pantry_items: { name: "Rice", category: "despensa", unit: null, stock: "0.5" },
        },
      ],
    });
    expect(await new SupabaseBaseListRepository(client).list("moons")).toEqual([
      {
        pantryItemId: "rice",
        name: "Rice",
        category: "despensa",
        unit: null,
        quantity: 3,
        stock: 0.5,
      },
    ]);
    expect(calls).toContainEqual(["is", "pantry_items.archived_at", null]);
  });
});

describe("SupabaseRestockHistory", () => {
  it("keeps asking until it has every row", async () => {
    const row = { item_id: "milk", quantity: 1, changed_at: "2026-12-01T10:00:00Z" };
    const { client, calls } = supabaseWith({ data: Array(1000).fill(row) }, { data: [row] });
    const history = new SupabaseRestockHistory(client);
    expect(await history.restocks("moons", new Date("2026-09-01"))).toHaveLength(1001);
    expect(calls.filter(([method]) => method === "range")).toEqual([
      ["range", 0, 999],
      ["range", 1000, 1999],
    ]);
  });
});
