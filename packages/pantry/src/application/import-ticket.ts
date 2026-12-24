import { calendarDate, isCategory } from "../domain";
import type { PurchaseRepository, TicketLine } from "./ports";

/** Scanned text can give a line with no name, no amount or a discount: none of them is a product. */
const isProduct = ({ name, qty, price, category }: TicketLine): boolean =>
  name.trim() !== "" && qty > 0 && price >= 0 && isCategory(category);

/** Puts a ticket in the pantry and in today's budget. Returns how many of its lines are products. */
export const importTicket = async (
  purchases: PurchaseRepository,
  familyGroupId: string,
  lines: readonly TicketLine[],
  now: Date,
): Promise<number> => {
  const products = lines.filter(isProduct);
  if (products.length > 0) {
    await purchases.importTicket(familyGroupId, calendarDate(now), products);
  }
  return products.length;
};
