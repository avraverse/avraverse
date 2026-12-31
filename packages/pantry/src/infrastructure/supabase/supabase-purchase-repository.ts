import type { SupabaseClient } from "@supabase/supabase-js";
import type { PurchaseRepository, TicketLine } from "../../application";
import type {
  CalendarDate,
  ManualExpense,
  Purchase,
  PurchaseLine,
} from "../../domain";
import { check } from "./check";
import {
  type PurchaseLineRow,
  type PurchaseRow,
  purchaseFromRow,
  purchaseLineFromRow,
} from "./rows";

const rowFromExpense = (expense: ManualExpense) => ({
  store_name: expense.storeName,
  purchased_on: expense.date,
  total: expense.total,
  tag: expense.tag,
});

export class SupabasePurchaseRepository implements PurchaseRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async find(familyGroupId: string, purchaseId: string): Promise<Purchase | undefined> {
    const { data } = await this.supabase
      .from("purchases")
      .select("*")
      .eq("id", purchaseId)
      .eq("family_group_id", familyGroupId)
      .maybeSingle();
    return data ? purchaseFromRow(data as PurchaseRow) : undefined;
  }

  async listBetween(
    familyGroupId: string,
    from: CalendarDate,
    to: CalendarDate,
  ): Promise<Purchase[]> {
    const { data } = check(
      await this.supabase
        .from("purchases")
        .select("*")
        .eq("family_group_id", familyGroupId)
        .gte("purchased_on", from)
        .lte("purchased_on", to)
        .order("purchased_on", { ascending: false }),
    );
    return ((data ?? []) as PurchaseRow[]).map(purchaseFromRow);
  }

  async importTicket(
    familyGroupId: string,
    date: CalendarDate,
    lines: readonly TicketLine[],
  ): Promise<void> {
    check(
      await this.supabase.rpc("import_ticket", {
        p_family_group_id: familyGroupId,
        p_purchased_on: date,
        p_lines: lines.map(({ name, category, qty, price, packAmount, packMeasure }) => ({
          name,
          category,
          quantity: qty,
          unit_price: price,
          pack_amount: packAmount ?? null,
          pack_measure: packMeasure ?? null,
        })),
      }),
    );
  }

  async addManual(familyGroupId: string, expense: ManualExpense): Promise<void> {
    check(
      await this.supabase.from("purchases").insert({
        family_group_id: familyGroupId,
        item_count: 0,
        source: "manual",
        ...rowFromExpense(expense),
      }),
    );
  }

  async updateManual(
    familyGroupId: string,
    purchaseId: string,
    expense: ManualExpense,
  ): Promise<void> {
    check(
      await this.supabase
        .from("purchases")
        .update(rowFromExpense(expense))
        .eq("id", purchaseId)
        .eq("family_group_id", familyGroupId),
    );
  }

  async remove(purchaseId: string, { takeOutStock }: { takeOutStock: boolean }): Promise<void> {
    check(
      await this.supabase.rpc("remove_purchase", {
        p_purchase_id: purchaseId,
        p_take_out_stock: takeOutStock,
      }),
    );
  }

  async lines(purchaseId: string): Promise<PurchaseLine[]> {
    const { data } = check(
      await this.supabase
        .from("purchase_lines")
        .select("*")
        .eq("purchase_id", purchaseId)
        .order("total", { ascending: false }),
    );
    return ((data ?? []) as PurchaseLineRow[]).map(purchaseLineFromRow);
  }
}
