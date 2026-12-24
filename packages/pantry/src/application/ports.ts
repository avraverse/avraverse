import type {
  Budget,
  BudgetPlan,
  CalendarDate,
  Category,
  Consumption,
  ItemDetails,
  ManualExpense,
  PantryItem,
  Purchase,
  PurchaseLine,
} from "../domain";

// Every port is asked on behalf of one family group and rejects with a `StorageError`
// when the storage fails.

export type NewItem = ItemDetails & { readonly barcode: string | null };

export interface PantryItemRepository {
  /** All the family's items, by name. */
  list(familyGroupId: string): Promise<PantryItem[]>;
  find(familyGroupId: string, itemId: string): Promise<PantryItem | undefined>;
  /** Returns the new item's id, or undefined when the storage does not give it back. */
  add(familyGroupId: string, item: NewItem): Promise<string | undefined>;
  update(familyGroupId: string, itemId: string, details: ItemDetails): Promise<void>;
  updateStock(familyGroupId: string, itemId: string, stock: number, price?: number): Promise<void>;
  remove(familyGroupId: string, itemIds: readonly string[]): Promise<void>;
  /** Hides an item but keeps its history. */
  archive(itemId: string): Promise<void>;
}

/** What went in and out of the pantry. */
export interface StockHistory {
  recordConsumption(itemId: string, quantity: number): Promise<void>;
  recordRestock(itemId: string, quantity: number): Promise<void>;
  /** Consumption of these items, from `since` on when it is given. */
  consumptions(itemIds: readonly string[], since?: Date): Promise<Consumption[]>;
  /** How many times the family consumed something, from `since` on. */
  countConsumptions(since: Date): Promise<number>;
}

export interface PriceRecord {
  readonly id: string;
  readonly price: number;
  /** ISO date and time. */
  readonly recordedAt: string;
}

export interface PriceHistory {
  record(itemId: string, price: number): Promise<void>;
  /** The last prices of an item, the newest first. */
  latest(itemId: string, limit: number): Promise<PriceRecord[]>;
}

export interface BudgetRepository {
  find(familyGroupId: string, budgetId: string): Promise<Budget | undefined>;
  /** The active budget whose period includes the day. */
  activeOn(familyGroupId: string, day: CalendarDate): Promise<Budget | undefined>;
  /** Saves the plan as the only active budget and returns its id. */
  start(familyGroupId: string, plan: BudgetPlan): Promise<string>;
}

export type NewPurchaseLine = Omit<PurchaseLine, "id">;

export interface PurchaseRepository {
  find(familyGroupId: string, purchaseId: string): Promise<Purchase | undefined>;
  /** Purchases between two days, both included, the newest first. */
  listBetween(familyGroupId: string, from: CalendarDate, to: CalendarDate): Promise<Purchase[]>;
  addTicket(familyGroupId: string, total: number, lines: readonly NewPurchaseLine[]): Promise<void>;
  addManual(familyGroupId: string, expense: ManualExpense): Promise<void>;
  updateManual(familyGroupId: string, purchaseId: string, expense: ManualExpense): Promise<void>;
  /** Rejects with the `purchase-not-found` pantry error when it is already gone. */
  remove(purchaseId: string): Promise<void>;
  /** What was bought, the most expensive line first. */
  lines(purchaseId: string): Promise<PurchaseLine[]>;
  /** The pantry items that were bought in it. */
  itemIds(purchaseId: string): Promise<string[]>;
}

export interface LowStockNotifier {
  notify(item: PantryItem): void;
}

export interface CatalogProduct {
  readonly name: string;
  readonly brand: string | null;
  readonly category: Category | null;
  readonly barcode: string;
}

/** A public catalogue of products. It never rejects: a failed search finds nothing. */
export interface ProductCatalog {
  findByBarcode(barcode: string): Promise<CatalogProduct | null>;
  searchByName(name: string): Promise<{ brand?: string; productName?: string }>;
}
