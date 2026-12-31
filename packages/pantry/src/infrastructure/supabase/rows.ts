import type {
  Budget,
  BudgetPeriod,
  Category,
  Currency,
  ItemDetails,
  Purchase,
  PurchaseLine,
  PurchaseSource,
  PurchaseTag,
} from "../../domain";
import { PantryItem } from "../../domain";

// The rows of the tables in `supabase/migrations`.

/** Numeric columns may arrive as text. */
type Numeric = number | string;

export interface ItemRow {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  unit: string | null;
  stock: Numeric;
  min_stock: Numeric;
  barcode: string | null;
  expires_at: string | null;
  created_at: string;
  pack_amount?: Numeric | null;
  pack_measure?: "piece" | "g" | "ml" | null;
  /**
   * One at most. It is a list because the API only knows a single row by a key on every column that
   * joins the tables. Empty when the item has no price, and for a helper.
   */
  item_prices: { price: Numeric }[];
}

export const itemFromRow = (row: ItemRow): PantryItem =>
  new PantryItem({
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category as Category,
    unit: row.unit,
    stock: Number(row.stock),
    minStock: Number(row.min_stock),
    price: Number(row.item_prices[0]?.price ?? 0),
    barcode: row.barcode,
    expiresAt: row.expires_at,
    addedAt: row.created_at,
    pack: row.pack_amount != null && row.pack_measure ? { amount: Number(row.pack_amount), measure: row.pack_measure } : null,
  });

/** All the details except the price, which has its own table. */
export const rowFromDetails = (details: ItemDetails) => ({
  name: details.name,
  category: details.category,
  stock: details.stock,
  min_stock: details.minStock,
  brand: details.brand,
  unit: details.unit,
  expires_at: details.expiresAt,
});

export interface BudgetRow {
  id: string;
  amount: Numeric;
  period: string;
  starts_on: string;
  ends_on: string;
  currency: string;
}

export const budgetFromRow = (row: BudgetRow): Budget => ({
  id: row.id,
  amount: Number(row.amount),
  period: row.period as BudgetPeriod,
  startDate: row.starts_on,
  endDate: row.ends_on,
  currency: row.currency as Currency,
});

export interface PurchaseRow {
  id: string;
  store_name: string | null;
  total: Numeric;
  item_count: number;
  purchased_on: string;
  source: string;
  tag: string | null;
}

export const purchaseFromRow = (row: PurchaseRow): Purchase => ({
  id: row.id,
  storeName: row.store_name,
  total: Number(row.total),
  itemCount: row.item_count,
  date: row.purchased_on,
  source: row.source as PurchaseSource,
  tag: row.tag as PurchaseTag | null,
});

export interface PurchaseLineRow {
  id: string;
  item_id: string | null;
  name: string;
  quantity: Numeric;
  unit_price: Numeric;
  total: Numeric;
}

export const purchaseLineFromRow = (row: PurchaseLineRow): PurchaseLine => ({
  id: row.id,
  itemId: row.item_id,
  name: row.name,
  quantity: Number(row.quantity),
  unitPrice: Number(row.unit_price),
  total: Number(row.total),
});
