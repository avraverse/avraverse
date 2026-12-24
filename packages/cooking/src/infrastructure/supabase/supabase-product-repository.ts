import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProductRepository } from "../../application";
import type { Measure, PackSize, Product } from "../../domain";
import { check } from "./check";

/** The categories of the pantry that people cook with. */
const FOOD = ["despensa", "frescos"];

interface ProductRow {
  id: string;
  name: string;
  category: string;
  unit: string | null;
  stock: number | string;
  pack_amount: number | string | null;
  pack_measure: Measure | null;
}

export class SupabaseProductRepository implements ProductRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(familyGroupId: string): Promise<Product[]> {
    const { data } = check(
      await this.supabase
        .from("pantry_items")
        .select("id, name, category, unit, stock, pack_amount, pack_measure")
        .eq("family_group_id", familyGroupId)
        .in("category", FOOD)
        .is("archived_at", null)
        .order("name"),
    );
    return ((data ?? []) as ProductRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      unit: row.unit,
      stock: Number(row.stock),
      pack:
        row.pack_amount !== null && row.pack_measure !== null
          ? { amount: Number(row.pack_amount), measure: row.pack_measure }
          : null,
    }));
  }

  async savePackSize(familyGroupId: string, pantryItemId: string, pack: PackSize): Promise<void> {
    check(
      await this.supabase
        .from("pantry_items")
        .update({ pack_amount: pack.amount, pack_measure: pack.measure })
        .eq("id", pantryItemId)
        .eq("family_group_id", familyGroupId),
    );
  }
}
