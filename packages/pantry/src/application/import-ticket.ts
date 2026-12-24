import type { ParsedTicketItem } from "../domain";
import { bestEffort } from "./best-effort";
import type { PantryItemRepository, PurchaseRepository, StockHistory } from "./ports";
import { StorageError } from "./storage-error";

export type TicketLine = Pick<ParsedTicketItem, "name" | "qty" | "price" | "category">;

export interface TicketImport {
  /** How many lines reached the pantry. */
  readonly imported: number;
  /** Why the purchase is missing from the budget, when it could not be saved. */
  readonly purchaseError?: unknown;
}

/**
 * Puts what is on a ticket in the pantry: more stock for the items the family already has, and new
 * items for the rest. A line that cannot be saved is skipped. The ticket also counts as a purchase
 * in the budget, but a failure there never undoes the import.
 */
export const importTicket = async (
  ports: { items: PantryItemRepository; history: StockHistory; purchases: PurchaseRepository },
  familyGroupId: string,
  lines: readonly TicketLine[],
): Promise<TicketImport> => {
  if (lines.length === 0) return { imported: 0 };

  const known = new Map<string, { id: string; stock: number }>();
  for (const { id, name, stock } of await ports.items.list(familyGroupId)) {
    known.set(name.toLowerCase(), { id, stock });
  }

  const saveLine = async (line: TicketLine): Promise<string | undefined> => {
    const key = line.name.toLowerCase();
    const existing = known.get(key);
    if (existing) {
      const stock = existing.stock + line.qty;
      await ports.items.updateStock(familyGroupId, existing.id, stock, line.price);
      known.set(key, { id: existing.id, stock });
      return existing.id;
    }
    const id = await ports.items.add(familyGroupId, {
      name: line.name,
      category: line.category,
      stock: line.qty,
      price: line.price,
      brand: null,
      unit: null,
      minStock: 0,
      barcode: null,
      expiresAt: null,
    });
    if (id !== undefined) known.set(key, { id, stock: line.qty });
    return id;
  };

  let imported = 0;
  for (const line of lines) {
    let itemId: string | undefined;
    try {
      itemId = await saveLine(line);
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
    }
    if (itemId === undefined) continue;
    await bestEffort(ports.history.recordRestock(itemId, line.qty));
    imported++;
  }
  if (imported === 0) return { imported };

  try {
    await ports.purchases.addTicket(
      familyGroupId,
      lines.reduce((sum, { price, qty }) => sum + price * qty, 0),
      lines.map(({ name, qty, price }) => ({
        itemId: known.get(name.toLowerCase())?.id ?? null,
        name,
        quantity: qty,
        unitPrice: price,
        total: price * qty,
      })),
    );
    return { imported };
  } catch (purchaseError) {
    return { imported, purchaseError };
  }
};
