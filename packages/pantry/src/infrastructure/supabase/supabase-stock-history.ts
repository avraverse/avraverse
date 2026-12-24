import type { SupabaseClient } from "@supabase/supabase-js";
import type { StockHistory } from "../../application";
import type { Consumption } from "../../domain";
import { check } from "./check";

/** Consumption and restocking share a table. The database functions write it. */
export class SupabaseStockHistory implements StockHistory {
  constructor(private readonly supabase: SupabaseClient) {}

  async consumptions(itemIds: readonly string[], since?: Date): Promise<Consumption[]> {
    const all = this.supabase
      .from("stock_changes")
      .select("item_id, quantity, changed_at")
      .in("item_id", itemIds)
      .eq("kind", "consumed");
    const { data } = check(await (since ? all.gte("changed_at", since.toISOString()) : all));
    return (data ?? []).map((row) => ({
      itemId: row.item_id,
      quantity: Number(row.quantity),
      date: row.changed_at,
    }));
  }

  async countConsumptions(familyGroupId: string, since: Date): Promise<number> {
    const { count } = check(
      await this.supabase
        .from("stock_changes")
        .select("id", { count: "exact", head: true })
        .eq("family_group_id", familyGroupId)
        .eq("kind", "consumed")
        .gte("changed_at", since.toISOString()),
    );
    return count ?? 0;
  }
}
