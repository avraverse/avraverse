import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewPurchaseLine, PurchaseRepository } from "../../application";
import {
  type CalendarDate,
  type ManualExpense,
  PantryError,
  type Purchase,
  type PurchaseLine,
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
  transaction_date: expense.date,
  total_amount: expense.total,
  tag: expense.tag,
});

export class SupabasePurchaseRepository implements PurchaseRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async find(familyGroupId: string, purchaseId: string): Promise<Purchase | undefined> {
    const { data } = await this.supabase
      .from("shopping_transactions")
      .select("*")
      .eq("id", purchaseId)
      .eq("household_id", familyGroupId)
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
        .from("shopping_transactions")
        .select("*")
        .eq("household_id", familyGroupId)
        .gte("transaction_date", from)
        .lte("transaction_date", to)
        .order("transaction_date", { ascending: false }),
    );
    return ((data ?? []) as PurchaseRow[]).map(purchaseFromRow);
  }

  async addTicket(
    familyGroupId: string,
    total: number,
    lines: readonly NewPurchaseLine[],
  ): Promise<void> {
    const { data } = check(
      await this.supabase
        .from("shopping_transactions")
        .insert({
          household_id: familyGroupId,
          total_amount: total,
          item_count: lines.length,
          source: "ocr",
        })
        .select("id")
        .single(),
    );
    const { id } = data as { id: string };
    check(
      await this.supabase.from("transaction_items").insert(
        lines.map((line) => ({
          transaction_id: id,
          product_id: line.itemId,
          product_name: line.name,
          quantity: line.quantity,
          unit_price: line.unitPrice,
          line_total: line.total,
        })),
      ),
    );
  }

  async addManual(familyGroupId: string, expense: ManualExpense): Promise<void> {
    check(
      await this.supabase.from("shopping_transactions").insert({
        household_id: familyGroupId,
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
        .from("shopping_transactions")
        .update(rowFromExpense(expense))
        .eq("id", purchaseId)
        .eq("household_id", familyGroupId),
    );
  }

  async remove(purchaseId: string): Promise<void> {
    // A database function hides the row, because the update policy rejects setting `deleted_at`.
    // It checks that the purchase belongs to the signed-in user's family.
    const answer = await this.supabase.rpc("soft_delete_transaction", { t_id: purchaseId });
    if (answer.error?.message === "Transaction not found or not authorized") {
      throw new PantryError("purchase-not-found");
    }
    check(answer);
  }

  async lines(purchaseId: string): Promise<PurchaseLine[]> {
    const { data } = check(
      await this.supabase
        .from("transaction_items")
        .select("*")
        .eq("transaction_id", purchaseId)
        .order("line_total", { ascending: false }),
    );
    return ((data ?? []) as PurchaseLineRow[]).map(purchaseLineFromRow);
  }

  async itemIds(purchaseId: string): Promise<string[]> {
    const { data } = check(
      await this.supabase
        .from("transaction_items")
        .select("product_id")
        .eq("transaction_id", purchaseId),
    );
    return ((data ?? []) as Pick<PurchaseLineRow, "product_id">[]).flatMap(({ product_id }) =>
      product_id === null ? [] : [product_id],
    );
  }
}
