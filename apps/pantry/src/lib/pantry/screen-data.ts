import type * as pantry from '@avraverse/pantry';
import type {
  BudgetSummary,
  PriceHistoryEntry,
  Product,
  ShoppingTransaction,
  TransactionItem,
} from '@/lib/types';

// From the domain to what the current screens show. It goes away with those screens.

export const toProduct = (item: pantry.PantryItem): Product => ({
  id: item.id,
  name: item.name,
  brand: item.brand,
  category: item.category,
  unit: item.unit,
  current_stock: item.stock,
  min_stock: item.minStock,
  price: item.price,
  barcode: item.barcode,
  expires_at: item.expiresAt,
  created_at: item.addedAt,
  pack_amount: item.pack?.amount ?? null,
  pack_measure: item.pack?.measure ?? null,
});

export const toPriceHistoryEntry = (
  productId: string,
  { id, price, recordedAt }: pantry.PriceRecord,
): PriceHistoryEntry => ({ id, product_id: productId, price, recorded_at: recordedAt });

export const toTransaction = (purchase: pantry.Purchase): ShoppingTransaction => ({
  id: purchase.id,
  store_name: purchase.storeName,
  total_amount: purchase.total,
  item_count: purchase.itemCount,
  transaction_date: purchase.date,
  source: purchase.source === 'manual' ? 'manual' : 'ocr',
  tag: purchase.tag,
});

export const toTransactionItem = (
  transactionId: string,
  line: pantry.PurchaseLine,
): TransactionItem => ({
  id: line.id,
  transaction_id: transactionId,
  product_id: line.itemId,
  product_name: line.name,
  quantity: line.quantity,
  unit_price: line.unitPrice,
  line_total: line.total,
});

export const toBudgetSummary = (summary: pantry.BudgetSummary): BudgetSummary => ({
  budget: {
    id: summary.budget.id,
    amount: summary.budget.amount,
    period_type: summary.budget.period,
    start_date: summary.budget.startDate,
    end_date: summary.budget.endDate,
    currency: summary.budget.currency,
  },
  spent: summary.spent,
  remaining: summary.remaining,
  percentage: summary.percentage,
  transactionCount: summary.purchases.length,
  currency: summary.budget.currency,
  manual_amount: summary.spentByHand,
  auto_amount: summary.spentOnTickets,
  has_manual: summary.spentByHand > 0,
  transactions: summary.purchases.map(toTransaction),
});
