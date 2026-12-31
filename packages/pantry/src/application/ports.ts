import type {
  Budget,
  BudgetPlan,
  CalendarDate,
  Category,
  Consumption,
  ItemDetails,
  ManualExpense,
  PantryItem,
  ParsedTicketItem,
  Purchase,
  PurchaseLine,
} from "../domain";

// Every port is asked on behalf of one family group and rejects with a `StorageError`
// when the storage fails.

export type NewItem = ItemDetails & { readonly barcode: string | null };

/** How much is left of an item after a change. */
export type StockLevel = Pick<PantryItem, "name" | "unit" | "stock" | "minStock">;

export interface PantryItemRepository {
  /** All the family's items, by name. */
  list(familyGroupId: string): Promise<PantryItem[]>;
  find(familyGroupId: string, itemId: string): Promise<PantryItem | undefined>;
  /** Returns the new item's id. */
  add(familyGroupId: string, item: NewItem): Promise<string>;
  update(familyGroupId: string, itemId: string, details: ItemDetails): Promise<void>;
  /**
   * Uses some of an item (below zero) or adds more, and writes it in the history. Several phones
   * can do it at once. Follows `PantryItem.changeStock`, and rejects with the same pantry errors.
   */
  changeStock(itemId: string, quantity: number): Promise<StockLevel>;
  remove(familyGroupId: string, itemIds: readonly string[]): Promise<void>;
  /** Hides an item but keeps its history. */
  archive(familyGroupId: string, itemId: string): Promise<void>;
}

/** What went in and out of the pantry. */
export interface StockHistory {
  /** Consumption of these items, from `since` on when it is given. */
  consumptions(itemIds: readonly string[], since?: Date): Promise<Consumption[]>;
  /** How many times the family consumed something, from `since` on. */
  countConsumptions(familyGroupId: string, since: Date): Promise<number>;
}

export interface PriceRecord {
  readonly id: string;
  readonly price: number;
  /** ISO date and time. */
  readonly recordedAt: string;
}

export interface PriceHistory {
  record(familyGroupId: string, itemId: string, price: number): Promise<void>;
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

/** One product on a ticket. */
export type TicketLine = Pick<ParsedTicketItem, "name" | "qty" | "price" | "category" | "packAmount" | "packMeasure">;

export interface PurchaseRepository {
  find(familyGroupId: string, purchaseId: string): Promise<Purchase | undefined>;
  /** Purchases between two days, both included, the newest first. */
  listBetween(familyGroupId: string, from: CalendarDate, to: CalendarDate): Promise<Purchase[]>;
  /**
   * Puts a ticket in the pantry and in the budget, all of it or nothing. A family's item with the
   * same name gets more stock and the new price, and the rest are new items.
   */
  importTicket(
    familyGroupId: string,
    date: CalendarDate,
    lines: readonly TicketLine[],
  ): Promise<void>;
  addManual(familyGroupId: string, expense: ManualExpense): Promise<void>;
  updateManual(familyGroupId: string, purchaseId: string, expense: ManualExpense): Promise<void>;
  /**
   * Deletes a purchase and, when the family asks for it, takes what was bought out of the stock,
   * all of it or nothing. The items stay, because the family may have had them before. Rejects
   * with the `purchase-not-found` pantry error when it is already gone.
   */
  remove(purchaseId: string, options: { takeOutStock: boolean }): Promise<void>;
  /** What was bought, the most expensive line first. */
  lines(purchaseId: string): Promise<PurchaseLine[]>;
}

export interface LowStockNotifier {
  notify(item: StockLevel): void;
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
