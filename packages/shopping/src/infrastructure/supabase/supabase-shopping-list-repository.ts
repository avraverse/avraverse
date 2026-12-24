import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShoppingListRepository } from "../../application";
import type { NewShoppingItem, ShoppingItem } from "../../domain";
import { check } from "./check";

interface ShoppingItemRow {
  id: string;
  item_id: string | null;
  name: string;
  category: string;
  unit: string | null;
  quantity: number;
  ticked_at: string | null;
}

export class SupabaseShoppingListRepository implements ShoppingListRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(familyGroupId: string): Promise<ShoppingItem[]> {
    const { data } = check(
      await this.supabase
        .from("shopping_items")
        .select("id, item_id, name, category, unit, quantity, ticked_at")
        .eq("family_group_id", familyGroupId)
        .order("created_at")
        .order("id"),
    );
    return ((data ?? []) as ShoppingItemRow[]).map((row) => ({
      id: row.id,
      pantryItemId: row.item_id,
      name: row.name,
      category: row.category,
      unit: row.unit,
      quantity: Number(row.quantity),
      ticked: row.ticked_at !== null,
    }));
  }

  async add(familyGroupId: string, items: readonly NewShoppingItem[]): Promise<void> {
    check(
      await this.supabase.rpc("add_to_shopping_list", {
        p_family_group_id: familyGroupId,
        p_lines: items.map(({ pantryItemId, name, category, unit, quantity }) => ({
          item_id: pantryItemId,
          name,
          category,
          unit,
          quantity,
        })),
      }),
    );
  }

  changeQuantity(shoppingItemId: string, quantity: number): Promise<void> {
    return this.update(shoppingItemId, { quantity });
  }

  tick(shoppingItemId: string, ticked: boolean): Promise<void> {
    return this.update(shoppingItemId, { ticked_at: ticked ? new Date().toISOString() : null });
  }

  async remove(shoppingItemId: string): Promise<void> {
    check(await this.supabase.from("shopping_items").delete().eq("id", shoppingItemId));
  }

  async finish(familyGroupId: string, { addToStock }: { addToStock: boolean }): Promise<void> {
    check(
      await this.supabase.rpc("finish_shopping", {
        p_family_group_id: familyGroupId,
        p_add_to_stock: addToStock,
      }),
    );
  }

  private async update(
    shoppingItemId: string,
    change: { quantity: number } | { ticked_at: string | null },
  ): Promise<void> {
    check(await this.supabase.from("shopping_items").update(change).eq("id", shoppingItemId));
  }
}
