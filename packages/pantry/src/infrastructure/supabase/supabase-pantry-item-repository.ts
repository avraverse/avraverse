import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewItem, PantryItemRepository } from "../../application";
import type { ItemDetails, PantryItem } from "../../domain";
import { check } from "./check";
import { itemFromRow, type ProductRow, rowFromDetails } from "./rows";

export class SupabasePantryItemRepository implements PantryItemRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(familyGroupId: string): Promise<PantryItem[]> {
    const { data } = check(
      await this.supabase
        .from("products")
        .select("*")
        .eq("household_id", familyGroupId)
        .order("name"),
    );
    return ((data ?? []) as ProductRow[]).map(itemFromRow);
  }

  async find(familyGroupId: string, itemId: string): Promise<PantryItem | undefined> {
    // `single` also answers with an error when there is no such row.
    const { data, error } = await this.supabase
      .from("products")
      .select("*")
      .eq("id", itemId)
      .eq("household_id", familyGroupId)
      .single();
    return error || !data ? undefined : itemFromRow(data as ProductRow);
  }

  async add(familyGroupId: string, item: NewItem): Promise<string | undefined> {
    const { data } = check(
      await this.supabase
        .from("products")
        .insert({ household_id: familyGroupId, ...rowFromDetails(item), barcode: item.barcode })
        .select("id")
        .single(),
    );
    return (data as { id: string } | null)?.id;
  }

  async update(familyGroupId: string, itemId: string, details: ItemDetails): Promise<void> {
    check(
      await this.supabase
        .from("products")
        .update(rowFromDetails(details))
        .eq("id", itemId)
        .eq("household_id", familyGroupId),
    );
  }

  async updateStock(
    familyGroupId: string,
    itemId: string,
    stock: number,
    price?: number,
  ): Promise<void> {
    check(
      await this.supabase
        .from("products")
        .update({ current_stock: stock, ...(price === undefined ? {} : { price }) })
        .eq("id", itemId)
        .eq("household_id", familyGroupId),
    );
  }

  async remove(familyGroupId: string, itemIds: readonly string[]): Promise<void> {
    check(
      await this.supabase
        .from("products")
        .delete()
        .in("id", itemIds)
        .eq("household_id", familyGroupId),
    );
  }

  async archive(itemId: string): Promise<void> {
    // The database function checks that the item belongs to the signed-in user's family.
    check(await this.supabase.rpc("soft_delete_product", { p_id: itemId }));
  }
}
