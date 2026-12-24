import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewItem, PantryItemRepository, StockLevel } from "../../application";
import type { ItemDetails, PantryItem } from "../../domain";
import { check } from "./check";
import { type ItemRow, itemFromRow, rowFromDetails } from "./rows";

const WITH_PRICE = "*, item_prices(price)";

/** Archived items stay in the table for their history, so every read leaves them out. */
export class SupabasePantryItemRepository implements PantryItemRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(familyGroupId: string): Promise<PantryItem[]> {
    const { data } = check(
      await this.supabase
        .from("pantry_items")
        .select(WITH_PRICE)
        .eq("family_group_id", familyGroupId)
        .is("archived_at", null)
        .order("name"),
    );
    return ((data ?? []) as ItemRow[]).map(itemFromRow);
  }

  async find(familyGroupId: string, itemId: string): Promise<PantryItem | undefined> {
    // An id that is not a UUID is an error for Postgres, and here it is an item that is not there.
    const { data } = await this.supabase
      .from("pantry_items")
      .select(WITH_PRICE)
      .eq("id", itemId)
      .eq("family_group_id", familyGroupId)
      .is("archived_at", null)
      .maybeSingle();
    return data ? itemFromRow(data as ItemRow) : undefined;
  }

  async add(familyGroupId: string, item: NewItem): Promise<string> {
    const { data } = check(
      await this.supabase
        .from("pantry_items")
        .insert({ family_group_id: familyGroupId, ...rowFromDetails(item), barcode: item.barcode })
        .select("id")
        .single(),
    );
    const { id } = data as { id: string };
    if (item.price > 0) {
      try {
        await this.savePrice(familyGroupId, id, item.price);
      } catch (error) {
        // Without this, trying again would add the item twice.
        await this.remove(familyGroupId, [id]);
        throw error;
      }
    }
    return id;
  }

  async update(familyGroupId: string, itemId: string, details: ItemDetails): Promise<void> {
    check(
      await this.supabase
        .from("pantry_items")
        .update(rowFromDetails(details))
        .eq("id", itemId)
        .eq("family_group_id", familyGroupId),
    );
    await this.savePrice(familyGroupId, itemId, details.price);
  }

  async changeStock(itemId: string, quantity: number): Promise<StockLevel> {
    const { data } = check(
      await this.supabase.rpc("change_stock", { p_item_id: itemId, p_quantity: quantity }),
    );
    const row = data as Pick<ItemRow, "name" | "unit" | "stock" | "min_stock">;
    return {
      name: row.name,
      unit: row.unit,
      stock: Number(row.stock),
      minStock: Number(row.min_stock),
    };
  }

  async remove(familyGroupId: string, itemIds: readonly string[]): Promise<void> {
    check(
      await this.supabase
        .from("pantry_items")
        .delete()
        .in("id", itemIds)
        .eq("family_group_id", familyGroupId),
    );
  }

  async archive(familyGroupId: string, itemId: string): Promise<void> {
    check(
      await this.supabase
        .from("pantry_items")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", itemId)
        .eq("family_group_id", familyGroupId),
    );
  }

  /** Prices have their own table, which only the adults of the family can see. */
  private async savePrice(familyGroupId: string, itemId: string, price: number): Promise<void> {
    check(
      await this.supabase
        .from("item_prices")
        .upsert(
          { item_id: itemId, family_group_id: familyGroupId, price },
          { onConflict: "item_id" },
        ),
    );
  }
}
