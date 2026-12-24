import {
  type Budget,
  type CalendarDate,
  type Consumption,
  PantryError,
  PantryItem,
  type PantryItemProps,
  type Purchase,
} from "../domain";
import type {
  BudgetRepository,
  PantryItemRepository,
  PriceHistory,
  PurchaseRepository,
  StockHistory,
  TicketLine,
} from "./ports";
import { StorageError } from "./storage-error";

/** The one family group that these ports know. Any other sees nothing. */
export const FAMILY = "family";

export const anItem = (props: Partial<PantryItemProps> & { id: string }): PantryItem =>
  new PantryItem({
    name: props.id,
    category: "despensa",
    brand: null,
    unit: null,
    stock: 1,
    minStock: 0,
    price: 0,
    expiresAt: null,
    barcode: null,
    addedAt: "2026-05-01T00:00:00Z",
    ...props,
  });

/** Storage for the use case tests. `failOn` makes the named methods fail. */
export const inMemoryPorts = (start: { items?: PantryItem[]; purchases?: Purchase[]; budget?: Budget } = {}) => {
  const failing = new Set<string>();
  const guard = (method: string) => {
    if (failing.has(method)) throw new StorageError(`${method} failed`);
  };
  const stored = new Map((start.items ?? []).map((item) => [item.id, item]));
  const purchased = new Map((start.purchases ?? []).map((purchase) => [purchase.id, purchase]));
  const saved = {
    consumptions: [] as Consumption[],
    prices: [] as { itemId: string; price: number }[],
    tickets: [] as { date: CalendarDate; lines: readonly TicketLine[] }[],
  };

  const items: PantryItemRepository = {
    async list(family) {
      guard("items.list");
      return family === FAMILY ? [...stored.values()] : [];
    },
    async find(family, id) {
      return family === FAMILY ? stored.get(id) : undefined;
    },
    async add(_family, item) {
      guard("items.add");
      const id = item.name.toLowerCase();
      stored.set(id, anItem({ ...item, id }));
      return id;
    },
    async update(_family, id, details) {
      guard("items.update");
      const item = stored.get(id);
      if (item) stored.set(id, new PantryItem({ ...item, ...details }));
    },
    async changeStock(id, quantity) {
      guard("items.changeStock");
      const item = stored.get(id)?.changeStock(quantity);
      if (!item) throw new PantryError("item-not-found");
      stored.set(id, item);
      if (quantity < 0) {
        saved.consumptions.push({ itemId: id, quantity: -quantity, date: new Date().toISOString() });
      }
      return item;
    },
    async remove(_family, ids) {
      for (const id of ids) stored.delete(id);
    },
    async archive(_family, id) {
      stored.delete(id);
    },
  };

  const history: StockHistory = {
    async consumptions(ids, since) {
      return saved.consumptions.filter(
        ({ itemId, date }) => ids.includes(itemId) && (!since || new Date(date) >= since),
      );
    },
    async countConsumptions(_family, since) {
      return saved.consumptions.filter(({ date }) => new Date(date) >= since).length;
    },
  };

  const prices: PriceHistory = {
    async record(_family, itemId, price) {
      guard("prices.record");
      saved.prices.push({ itemId, price });
    },
    async latest() {
      return [];
    },
  };

  const budgets: BudgetRepository = {
    async find(family, id) {
      return family === FAMILY && start.budget?.id === id ? start.budget : undefined;
    },
    async activeOn(family, day) {
      const { budget } = start;
      if (family !== FAMILY || !budget) return undefined;
      return budget.startDate <= day && day <= budget.endDate ? budget : undefined;
    },
    async start() {
      return "budget";
    },
  };

  const purchases: PurchaseRepository = {
    async find(family, id) {
      return family === FAMILY ? purchased.get(id) : undefined;
    },
    async listBetween(family, from, to) {
      if (family !== FAMILY) return [];
      return [...purchased.values()].filter(({ date }) => from <= date && date <= to);
    },
    async importTicket(_family, date, lines) {
      guard("purchases.importTicket");
      saved.tickets.push({ date, lines });
    },
    async addManual() {},
    async updateManual(_family, id, expense) {
      const purchase = purchased.get(id);
      if (purchase) purchased.set(id, { ...purchase, ...expense });
    },
    async remove(id) {
      if (!purchased.delete(id)) throw new PantryError("purchase-not-found");
    },
    async lines() {
      return [];
    },
  };

  return {
    items,
    history,
    prices,
    budgets,
    purchases,
    saved,
    stored,
    purchased,
    failOn: (...methods: string[]) => {
      for (const method of methods) failing.add(method);
    },
  };
};
