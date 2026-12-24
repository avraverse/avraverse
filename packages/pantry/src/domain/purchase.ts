import { type CalendarDate, isCalendarDate } from "./calendar-date";
import { PantryError } from "./pantry-error";

/** The keys are saved data, so they are never translated. */
export const PURCHASE_TAGS = ["mensual", "semanal", "diaria", "imprevisto"] as const;
export type PurchaseTag = (typeof PURCHASE_TAGS)[number];
export const DEFAULT_PURCHASE_TAG: PurchaseTag = "diaria";

/** Read from a ticket, or written by hand. */
export type PurchaseSource = "ticket" | "manual";

/** One time that the family spent money on shopping. */
export interface Purchase {
  readonly id: string;
  readonly storeName: string | null;
  readonly total: number;
  readonly itemCount: number;
  readonly date: CalendarDate;
  readonly source: PurchaseSource;
  readonly tag: PurchaseTag | null;
}

export interface PurchaseLine {
  readonly id: string;
  /** Null when the item is not in the pantry. */
  readonly itemId: string | null;
  readonly name: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly total: number;
}

/** An expense that a family member writes by hand. */
export interface ManualExpense {
  readonly storeName: string | null;
  readonly total: number;
  readonly date: CalendarDate;
  readonly tag: PurchaseTag;
}

export const manualExpense = (input: {
  storeName: string | null;
  total: number;
  date: string;
  tag: string;
}): ManualExpense => {
  if (!isCalendarDate(input.date)) throw new PantryError("purchase-date-invalid");
  if (!(input.total > 0)) throw new PantryError("amount-not-positive");
  const tag = input.tag.trim();
  if (!tag) throw new PantryError("purchase-tag-missing");
  if (!PURCHASE_TAGS.includes(tag as PurchaseTag)) throw new PantryError("purchase-tag-unknown");
  return { ...input, tag: tag as PurchaseTag };
};

/** Only what was written by hand can be edited; a ticket stays as it was read. */
export const checkEditable = ({ source }: Pick<Purchase, "source">): void => {
  if (source !== "manual") throw new PantryError("purchase-not-manual");
};
