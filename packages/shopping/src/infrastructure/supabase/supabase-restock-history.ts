import type { SupabaseClient } from "@supabase/supabase-js";
import type { RestockHistory } from "../../application";
import type { Restock } from "../../domain";
import { check } from "./check";

/** Supabase answers with at most 1000 rows, and four months of tickets can have more. */
const PAGE = 1000;

export class SupabaseRestockHistory implements RestockHistory {
  constructor(private readonly supabase: SupabaseClient) {}

  async restocks(familyGroupId: string, since: Date): Promise<Restock[]> {
    const restocks: Restock[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data } = check(
        await this.supabase
          .from("stock_changes")
          .select("item_id, quantity, changed_at, pantry_items!inner(archived_at)")
          .eq("family_group_id", familyGroupId)
          .eq("kind", "restocked")
          .gte("changed_at", since.toISOString())
          .is("pantry_items.archived_at", null)
          .order("changed_at")
          .order("id")
          .range(from, from + PAGE - 1),
      );
      const rows = data ?? [];
      restocks.push(
        ...rows.map((row) => ({
          pantryItemId: row.item_id as string,
          quantity: Number(row.quantity),
          date: row.changed_at as string,
        })),
      );
      if (rows.length < PAGE) return restocks;
    }
  }
}
