import type { SupabaseClient } from "@supabase/supabase-js";
import type { PriceHistory, PriceRecord } from "../../application";
import { check } from "./check";

export class SupabasePriceHistory implements PriceHistory {
  constructor(private readonly supabase: SupabaseClient) {}

  async record(itemId: string, price: number): Promise<void> {
    check(await this.supabase.from("price_history").insert({ product_id: itemId, price }));
  }

  async latest(itemId: string, limit: number): Promise<PriceRecord[]> {
    const { data } = check(
      await this.supabase
        .from("price_history")
        .select("id, price, recorded_at")
        .eq("product_id", itemId)
        .order("recorded_at", { ascending: false })
        .limit(limit),
    );
    return (data ?? []).map((row) => ({
      id: row.id,
      price: Number(row.price),
      recordedAt: row.recorded_at,
    }));
  }
}
