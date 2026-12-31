import {
  isLowStock as isItemLowStock,
  PURCHASE_TAGS,
  type BudgetPeriod,
  type Category,
  type Currency,
  type PurchaseTag,
} from '@avraverse/pantry';

// ============================================================
// What the current screens show. They still use the names of the database columns.
// `lib/pantry/screen-data.ts` builds these from the domain types of `@avraverse/pantry`,
// which the new screens will use directly.
// ============================================================

export type { Category };

export const CATEGORIES = [
  { key: 'despensa', label: 'Despensa', emoji: '🍞' },
  { key: 'higiene', label: 'Higiene', emoji: '🧴' },
  { key: 'bebe', label: 'Bebé', emoji: '👶' },
  { key: 'limpieza', label: 'Limpieza', emoji: '🧹' },
  { key: 'frescos', label: 'Frescos', emoji: '🥛' },
  { key: 'farmacia', label: 'Farmacia', emoji: '💊' },
] as const satisfies readonly { key: Category; label: string; emoji: string }[];

const _categoryMap = new Map<Category, (typeof CATEGORIES)[number]>(
  CATEGORIES.map((c) => [c.key, c]),
);

export function categoryLabel(key: Category): (typeof CATEGORIES)[number]['label'] {
  return _categoryMap.get(key)!.label;
}

export function categoryEmoji(key: Category): string {
  return _categoryMap.get(key)!.emoji;
}

export function isLowStock(product: Pick<Product, 'min_stock' | 'current_stock'>): boolean {
  return isItemLowStock({ stock: product.current_stock, minStock: product.min_stock });
}

export interface Product {
  id: string;
  household_id?: string;
  name: string;
  brand: string | null;
  category: Category;
  unit: string | null;
  current_stock: number;
  min_stock: number;
  price: number;
  barcode: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at?: string;
  pack_amount?: number | null;
  pack_measure?: 'piece' | 'g' | 'ml' | null;
}

export interface PriceHistoryEntry {
  id: string;
  product_id: string;
  price: number;
  recorded_at: string;
}

export type BudgetCurrency = Currency;

export interface Budget {
  id: string;
  household_id?: string;
  amount: number;
  period_type: BudgetPeriod;
  start_date: string; // "YYYY-MM-DD"
  end_date: string; // "YYYY-MM-DD"
  is_active?: boolean;
  currency: BudgetCurrency;
  created_at?: string;
  updated_at?: string;
}

export type ShoppingTransactionTag = PurchaseTag;
export const SHOPPING_TRANSACTION_TAGS: readonly ShoppingTransactionTag[] = PURCHASE_TAGS;

export interface ShoppingTransaction {
  id: string;
  household_id?: string;
  store_name: string | null;
  total_amount: number;
  item_count: number;
  transaction_date: string; // "YYYY-MM-DD"
  source: 'ocr' | 'manual';
  notes?: string | null;
  tag: ShoppingTransactionTag | null;
  created_at?: string;
}

export interface TransactionItem {
  id: string;
  transaction_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at?: string;
}

export interface BudgetSummary {
  budget: Budget;
  spent: number;
  remaining: number;
  percentage: number; // 0-100
  transactionCount: number;
  currency: BudgetCurrency;
  manual_amount: number; // spent on expenses written by hand
  auto_amount: number; // spent on tickets
  has_manual: boolean;
  transactions: ShoppingTransaction[];
}
