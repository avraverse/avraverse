import type {
  Budget,
  BudgetPeriod,
  Category,
  Currency,
  ItemDetails,
  Purchase,
  PurchaseLine,
  PurchaseTag,
} from "../../domain";
import { DEFAULT_CURRENCY, PantryItem } from "../../domain";

// The tables keep their first names: a family group is a `household`, an item is a `product`
// and a purchase is a `shopping_transaction`. Only this folder knows them.

/** Numeric columns may arrive as text. */
type Numeric = number | string;

export interface ProductRow {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  unit: string | null;
  current_stock: Numeric;
  min_stock: Numeric;
  price: Numeric;
  barcode: string | null;
  expires_at: string | null;
  created_at: string;
}

export const itemFromRow = (row: ProductRow): PantryItem =>
  new PantryItem({
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category as Category,
    unit: row.unit,
    stock: Number(row.current_stock),
    minStock: Number(row.min_stock),
    price: Number(row.price),
    barcode: row.barcode,
    expiresAt: row.expires_at,
    addedAt: row.created_at,
  });

export const rowFromDetails = (details: ItemDetails) => ({
  name: details.name,
  category: details.category,
  current_stock: details.stock,
  min_stock: details.minStock,
  brand: details.brand,
  unit: details.unit,
  price: details.price,
  expires_at: details.expiresAt,
});

export interface BudgetRow {
  id: string;
  amount: Numeric;
  period_type: string;
  start_date: string;
  end_date: string;
  currency: string | null;
}

export const budgetFromRow = (row: BudgetRow): Budget => ({
  id: row.id,
  amount: Number(row.amount),
  period: row.period_type as BudgetPeriod,
  startDate: row.start_date,
  endDate: row.end_date,
  currency: (row.currency as Currency | null) ?? DEFAULT_CURRENCY,
});

export interface PurchaseRow {
  id: string;
  store_name: string | null;
  total_amount: Numeric;
  item_count: number;
  transaction_date: string;
  source: string;
  tag: string | null;
}

export const purchaseFromRow = (row: PurchaseRow): Purchase => ({
  id: row.id,
  storeName: row.store_name,
  total: Number(row.total_amount),
  itemCount: row.item_count,
  date: row.transaction_date,
  source: row.source === "manual" ? "manual" : "ticket",
  tag: row.tag as PurchaseTag | null,
});

export interface PurchaseLineRow {
  id: string;
  product_id: string | null;
  product_name: string;
  quantity: Numeric;
  unit_price: Numeric;
  line_total: Numeric;
}

export const purchaseLineFromRow = (row: PurchaseLineRow): PurchaseLine => ({
  id: row.id,
  itemId: row.product_id,
  name: row.product_name,
  quantity: Number(row.quantity),
  unitPrice: Number(row.unit_price),
  total: Number(row.line_total),
});
