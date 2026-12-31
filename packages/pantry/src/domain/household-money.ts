
/**
 * Household money (ins/outs) imported from a family spreadsheet.
 * Privacy by construction: an entry NEVER carries a person, account, card,
 * email, device or free-text label. The spreadsheet label is reduced on the
 * phone to a generic category key before anything is stored, so a database
 * leak shows amounts by generic category under a pseudonymous household id
 * and cannot pinpoint who loaded or owns an entry.
 */
export type MoneyKind = "income" | "expense" | "transfer" | "balance";
export type MoneyCategory =
  | "salary" | "other-income" | "rent" | "utilities" | "internet"
  | "supermarket" | "transport" | "storage" | "subscriptions" | "savings"
  | "children" | "pets" | "loan" | "card" | "financed" | "leisure"
  | "personal" | "extras" | "account-balance" | "other";

export interface MoneyEntry {
  month: string; // YYYY-MM
  kind: MoneyKind;
  category: MoneyCategory;
  /** Generic, scrubbed label key only — never the raw spreadsheet text. */
  labelKey: MoneyCategory;
  planCents: number;
  paidCents: number;
  /** Stable dedupe key: re-import updates instead of duplicating. */
  fingerprint: string;
  /** True when this paid amount already includes Pantry ticket spend. */
  includesPantrySpend?: boolean;
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const RULES: Array<[RegExp, MoneyCategory, MoneyKind]> = [
  [/nomina|salary|sueldo/, "salary", "income"],
  [/ingreso|emprendimiento|inversion|reintegro|bonificacion/, "other-income", "income"],
  [/alquiler|rent/, "rent", "expense"],
  [/luz|agua|gas|electric/, "utilities", "expense"],
  [/internet|fibra/, "internet", "expense"],
  [/supermercado|super|mercado/, "supermarket", "expense"],
  [/transporte|bus|metro|tren/, "transport", "expense"],
  [/bodega|trastero|storage/, "storage", "expense"],
  [/google|netflix|claude|suscrip|subscription/, "subscriptions", "expense"],
  [/ahorro|savings|fondo/, "savings", "transfer"],
  [/cole|cooperativa|escuela|school/, "children", "expense"],
  [/titan|mascota|pet|perro|gato/, "pets", "expense"],
  [/prestamo|loan|cofidis/, "loan", "expense"],
  [/financiad|aplazame|cuotas|renting/, "financed", "expense"],
  [/\btc\b|tarjeta|card|carrefour|santander/, "card", "expense"],
  [/ocio|citas|leisure|disfrute/, "leisure", "expense"],
  [/^para |personal/, "personal", "expense"],
  [/extras|regalos/, "extras", "expense"],
  [/lo que hay.*cuenta|saldo|balance/, "account-balance", "balance"],
];

/**
 * Reduce a raw spreadsheet label to a generic category. Names, card digits,
 * bank names and free text are discarded here and never leave the device.
 */
export function scrubMoneyLabel(raw: string): { category: MoneyCategory; kind: MoneyKind } {
  const text = norm(raw);
  for (const [re, category, kind] of RULES) if (re.test(text)) return { category, kind };
  return { category: "other", kind: "expense" };
}

export const moneyFingerprint = (month: string, category: MoneyCategory, slot: number) =>
  `${month}|${category}|${slot}`;

export interface PlanRow {
  label: string;
  /** month -> [plan, paid] in euros, as read from the spreadsheet grid. */
  months: Record<string, [number | null, number | null]>;
}

/**
 * Map spreadsheet Plan rows (income block, expense block, balance rows;
 * month triplets Plan/Pagado/Por pagar) to scrubbed entries. Rows sharing a
 * generic category keep separate slots so card rows stay distinct amounts
 * without keeping their identifying labels.
 */
export function entriesFromPlanRows(rows: PlanRow[]): MoneyEntry[] {
  const slots = new Map<string, number>();
  const entries: MoneyEntry[] = [];
  for (const row of rows) {
    const { category, kind } = scrubMoneyLabel(row.label);
    for (const [month, [plan, paid]] of Object.entries(row.months)) {
      if (plan == null && paid == null) continue;
      const slotKey = `${month}|${category}`;
      const slot = slots.get(slotKey) ?? 0;
      slots.set(slotKey, slot + 1);
      entries.push({
        month, kind, category, labelKey: category,
        planCents: Math.round((plan ?? 0) * 100),
        paidCents: Math.round((paid ?? 0) * 100),
        fingerprint: moneyFingerprint(month, category, slot),
        includesPantrySpend: category === "supermarket",
      });
    }
  }
  return entries;
}

export interface MonthSummary {
  month: string;
  incomePlanCents: number; incomePaidCents: number;
  expensePlanCents: number; expensePaidCents: number;
  stillToPayCents: number;
  accountBalanceCents: number | null;
  /** Balance minus what is still to pay — the spreadsheet "queda libre". */
  freeCents: number | null;
  /** Pantry ticket spend already inside the supermarket paid amount. */
  pantrySpendAlreadyCountedCents: number;
}

export function summarizeMoneyMonth(
  entries: MoneyEntry[], month: string, pantryTicketSpendCents = 0,
): MonthSummary {
  const rows = entries.filter((e) => e.month === month);
  const sum = (kind: MoneyKind, field: "planCents" | "paidCents") =>
    rows.filter((e) => e.kind === kind).reduce((a, e) => a + e[field], 0);
  const expensePlan = sum("expense", "planCents") + sum("transfer", "planCents");
  const expensePaid = sum("expense", "paidCents") + sum("transfer", "paidCents");
  const balance = rows.find((e) => e.kind === "balance");
  const stillToPay = Math.max(0, expensePlan - expensePaid);
  return {
    month,
    incomePlanCents: sum("income", "planCents"),
    incomePaidCents: sum("income", "paidCents"),
    expensePlanCents: expensePlan,
    expensePaidCents: expensePaid,
    stillToPayCents: stillToPay,
    accountBalanceCents: balance ? balance.paidCents || balance.planCents : null,
    freeCents: balance ? (balance.paidCents || balance.planCents) - stillToPay : null,
    // Supermarket paid already contains the Pantry tickets: report it, never add it again.
    pantrySpendAlreadyCountedCents: Math.min(pantryTicketSpendCents, expensePaid),
  };
}

/** Merge a re-import: same fingerprint updates amounts, never duplicates. */
export function mergeMoneyEntries(existing: MoneyEntry[], incoming: MoneyEntry[]): MoneyEntry[] {
  const byPrint = new Map(existing.map((e) => [e.fingerprint, e]));
  for (const e of incoming) byPrint.set(e.fingerprint, e);
  return [...byPrint.values()];
}
