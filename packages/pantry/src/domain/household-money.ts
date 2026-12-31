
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

/* ---- Flexibility (Fabio, 2026-12-31): installments, many incomes ---- */

/** How an entry repeats: fixed monthly, variable amount, or one-off. */
export type MoneyRecurrence = "recurring" | "variable" | "one-off";

/** Generic income source kinds — never a person or employer name. */
export type IncomeSourceKind =
  | "salary" | "freelance" | "business" | "investment"
  | "benefit" | "refund" | "other-income";

export interface IncomeSource {
  /** Pseudonymous slot, e.g. "income-1"; several salaries stay distinct. */
  slot: string;
  sourceKind: IncomeSourceKind;
  recurrence: MoneyRecurrence;
  /** Day of month expected (1-31), optional. */
  dueDay?: number;
}

/** Installment plan (cuotas) like the spreadsheet financed rows. */
export interface InstallmentPlan {
  /** Pseudonymous slot, e.g. "financed-1"; no product/bank/person text. */
  slot: string;
  category: MoneyCategory;
  totalCents: number;
  installmentCount: number;
  paidCount: number;
  monthlyCents: number;
  /** First installment month, YYYY-MM. */
  startMonth: string;
  dueDay?: number;
}

const addMonths = (month: string, n: number): string => {
  const [y = 0, m = 1] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
};

export interface InstallmentState {
  remainingCount: number;
  remainingCents: number;
  endMonth: string;
  nextDueMonth: string | null;
  /** Amount to clear the plan today (early payoff, no interest assumed). */
  earlyPayoffCents: number;
  done: boolean;
}

export function installmentState(plan: InstallmentPlan): InstallmentState {
  const paidCount = Math.min(plan.paidCount, plan.installmentCount);
  const remainingCount = plan.installmentCount - paidCount;
  // Last installment absorbs rounding so paid + remaining always = total.
  const remainingCents = Math.max(0, plan.totalCents - paidCount * plan.monthlyCents);
  return {
    remainingCount,
    remainingCents,
    endMonth: addMonths(plan.startMonth, plan.installmentCount - 1),
    nextDueMonth: remainingCount > 0 ? addMonths(plan.startMonth, paidCount) : null,
    earlyPayoffCents: remainingCents,
    done: remainingCount === 0,
  };
}

/** Monthly plan entries generated by an installment plan (plan vs paid). */
export function entriesFromInstallment(plan: InstallmentPlan): MoneyEntry[] {
  return Array.from({ length: plan.installmentCount }, (_, i) => {
    const month = addMonths(plan.startMonth, i);
    const isLast = i === plan.installmentCount - 1;
    const amount = isLast
      ? plan.totalCents - plan.monthlyCents * (plan.installmentCount - 1)
      : plan.monthlyCents;
    return {
      month, kind: "expense" as MoneyKind, category: plan.category,
      labelKey: plan.category, planCents: amount,
      paidCents: i < plan.paidCount ? amount : 0,
      fingerprint: `${month}|${plan.category}|${plan.slot}`,
    };
  });
}

/**
 * Excel mapping for flexibility: a financed/cuotas row with a repeated
 * monthly amount across months becomes an installment plan; each income
 * row becomes its own generic income source slot (recurring when the
 * planned amount repeats, variable when it changes month to month).
 */
export function flexibilityFromPlanRows(rows: PlanRow[]): {
  incomeSources: IncomeSource[];
  installments: InstallmentPlan[];
} {
  const incomeSources: IncomeSource[] = [];
  const installments: InstallmentPlan[] = [];
  let incomeSlot = 0;
  let financedSlot = 0;
  for (const row of rows) {
    const { category, kind } = scrubMoneyLabel(row.label);
    const months = Object.entries(row.months)
      .filter(([, [plan, paid]]) => plan != null || paid != null)
      .sort(([a], [b]) => a.localeCompare(b));
    if (months.length === 0) continue;
    if (kind === "income") {
      incomeSlot += 1;
      const plans = months.map(([, [plan]]) => plan ?? 0);
      const recurring = plans.every((p) => p === plans[0]) && months.length > 1;
      incomeSources.push({
        slot: `income-${incomeSlot}`,
        sourceKind: category === "salary" ? "salary" : "other-income",
        recurrence: recurring ? "recurring" : months.length > 1 ? "variable" : "one-off",
      });
    } else if (category === "financed" || category === "loan") {
      financedSlot += 1;
      const first = months[0]?.[1] ?? [null, null];
      const monthly = Math.round((first[0] ?? first[1] ?? 0) * 100);
      const paidCount = months.filter(([, [, paid]]) => (paid ?? 0) > 0).length;
      installments.push({
        slot: `${category}-${financedSlot}`,
        category,
        totalCents: monthly * months.length,
        installmentCount: months.length,
        paidCount,
        monthlyCents: monthly,
        startMonth: months[0]?.[0] ?? "1970-01",
      });
    }
  }
  return { incomeSources, installments };
}

/** Due-date view: what is due in a month, still unpaid, by generic slot. */
export function dueInMonth(
  installments: InstallmentPlan[], month: string,
): Array<{ slot: string; category: MoneyCategory; dueDay: number | null; amountCents: number }> {
  return installments.flatMap((plan) =>
    entriesFromInstallment(plan)
      .filter((e) => e.month === month && e.paidCents < e.planCents)
      .map((e) => ({
        slot: plan.slot, category: plan.category,
        dueDay: plan.dueDay ?? null, amountCents: e.planCents - e.paidCents,
      })),
  );
}
