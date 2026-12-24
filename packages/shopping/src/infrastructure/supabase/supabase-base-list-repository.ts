import type { SupabaseClient } from "@supabase/supabase-js";
import type { BaseListRepository } from "../../application";
import type { BaseListItem } from "../../domain";
import { check } from "./check";

interface BaseListRow {
  item_id: string;
  quantity: number;
  pantry_items: { name: string; category: string; unit: string | null; stock: number };
}

export class SupabaseBaseListRepository implements BaseListRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(familyGroupId: string): Promise<BaseListItem[]> {
    // A product that the family removed keeps its row, and comes back with it.
    const { data } = check(
      await this.supabase
        .from("base_list_items")
        .select("item_id, quantity, pantry_items!inner(name, category, unit, stock)")
        .eq("family_group_id", familyGroupId)
        .is("pantry_items.archived_at", null),
    );
    return ((data ?? []) as unknown as BaseListRow[]).map((row) => ({
      pantryItemId: row.item_id,
      name: row.pantry_items.name,
      category: row.pantry_items.category,
      unit: row.pantry_items.unit,
      quantity: Number(row.quantity),
      stock: Number(row.pantry_items.stock),
    }));
  }

  async save(familyGroupId: string, pantryItemId: string, quantity: number): Promise<void> {
    check(
      await this.supabase
        .from("base_list_items")
        .upsert(
          { item_id: pantryItemId, family_group_id: familyGroupId, quantity },
          { onConflict: "item_id" },
        ),
    );
  }

  async remove(familyGroupId: string, pantryItemId: string): Promise<void> {
    check(
      await this.supabase
        .from("base_list_items")
        .delete()
        .eq("family_group_id", familyGroupId)
        .eq("item_id", pantryItemId),
    );
  }
}
