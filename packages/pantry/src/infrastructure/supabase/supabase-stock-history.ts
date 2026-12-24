import type { SupabaseClient } from "@supabase/supabase-js";
import type { StockHistory } from "../../application";
import type { Consumption } from "../../domain";
import { check } from "./check";

/** Consumption and restocking share a table: a `type` of null means consumption. */
export class SupabaseStockHistory implements StockHistory {
  constructor(private readonly supabase: SupabaseClient) {}

  recordConsumption(itemId: string, quantity: number): Promise<void> {
    return this.record(itemId, quantity, null);
  }

  recordRestock(itemId: string, quantity: number): Promise<void> {
    return this.record(itemId, quantity, "restock");
  }

  async consumptions(itemIds: readonly string[], since?: Date): Promise<Consumption[]> {
    const all = this.supabase
      .from("consumption_logs")
      .select("product_id, qty, date")
      .in("product_id", itemIds)
      .is("type", null);
    const { data } = check(await (since ? all.gte("date", since.toISOString()) : all));
    return (data ?? []).map((row) => ({
      itemId: row.product_id,
      quantity: Number(row.qty),
      date: row.date,
    }));
  }

  async countConsumptions(since: Date): Promise<number> {
    // The logs have no family group column: row level security keeps the other families' out.
    const { count } = check(
      await this.supabase
        .from("consumption_logs")
        .select("id", { count: "exact", head: true })
        .is("type", null)
        .gte("created_at", since.toISOString()),
    );
    return count ?? 0;
  }

  private async record(itemId: string, qty: number, type: "restock" | null): Promise<void> {
    check(await this.supabase.from("consumption_logs").insert({ product_id: itemId, qty, type }));
  }
}
