export type Row = {
  kind: string; category: string; plan: number; paid: number; section?: string;
  monthly?: number; count?: number; paidCount?: number; startDate?: string;
  tin?: number | null; tae?: number | null;
};
export const BASE = ["income", "mandatory", "debts", "cards", "extras", "balance"] as const;
export const parseAmount = (v: string): number => {
  const clean = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v;
  const n = Number.parseFloat(clean);
  return Number.isFinite(n) ? n : 0;
};
export const sanitizeAmount = (v: string): string => {
  const x = v.replace(/[^0-9.,]/g, "");
  const i = x.search(/[.,]/);
  return i >= 0 ? x.slice(0, i + 1) + x.slice(i + 1).replace(/[.,]/g, "") : x;
};
/** Generic slug only: digits/names/banks/cards never reach the table. */
export const slug = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || "other";
export const inferSection = (r: Row): string =>
  r.section ?? (r.kind === "income" ? "income" : r.kind === "balance" ? "balance"
    : ["loan", "financed", "prestamo", "financiado"].includes(r.category) ? "debts"
    : ["card", "tarjeta"].includes(r.category) ? "cards"
    : ["rent", "alquiler", "utilities", "servicios", "internet", "supermarket",
       "supermercado", "transport", "transporte"].includes(r.category) ? "mandatory" : "extras");
const TWINS: Record<string, string[]> = {
  salary: ["salario"], rent: ["alquiler"], supermarket: ["supermercado"],
  card: ["tarjeta"], financed: ["financiado"], "account-balance": ["saldo-en-cuenta"],
};
export const dedupeSampleTwins = (rows: Row[]): Row[] =>
  rows.filter((r, i) => {
    const twins = TWINS[r.category];
    if (twins && rows.some((x, j) => j !== i && twins.includes(x.category))) return false;
    return rows.findIndex((x) => x.section === r.section && x.category === r.category
      && x.plan === r.plan && x.paid === r.paid) === i;
  });
export const shiftMonth = (month: string, n: number): string => {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
export const monthResult = (rows: Row[]): number => {
  const still = rows.filter((r) => r.kind === "expense")
    .reduce((a, r) => a + Math.max(0, r.plan - r.paid), 0);
  const balance = rows.find((r) => r.kind === "balance");
  return balance ? balance.paid - still
    : rows.filter((r) => r.kind === "income").reduce((a, r) => a + r.paid, 0)
      - rows.filter((r) => r.kind === "expense").reduce((a, r) => a + r.paid, 0);
};
export const CURRENCIES = ["EUR", "USD", "GBP", "ARS", "MXN", "BRL", "CHF", "JPY", "KRW"] as const;
/** Always two decimals, every currency (JPY/KRW included): Fabio's rule. */
export const formatAmount = (n: number, currency: string, locale: string): string =>
  new Intl.NumberFormat(locale, { style: "currency", currency,
    minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
/** Amount input display: two decimals, locale separator, grouped (1.251,61 / 1,251.61). */
export const amountInputText = (n: number, locale: string): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
export const decimalPlaceholder = (locale: string): string => amountInputText(0, locale);
/** Connected-apps toggles: only generic total+category crosses, never names/products. */
export const CONNECTED_APPS = ["pantry-supermarket", "pantry-spend", "pets-vet", "budget-mcp"] as const;
export const connectedDefaults = (): Record<string, boolean> =>
  Object.fromEntries(CONNECTED_APPS.map((k) => [k, k === "pantry-supermarket"]));
export const parseConnected = (raw: string | null): Record<string, boolean> => {
  const d = connectedDefaults();
  try { const p = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    for (const k of CONNECTED_APPS) if (typeof p[k] === "boolean") d[k] = p[k] as boolean;
  } catch { /* defaults */ }
  return d;
};
export const THEMES = ["system", "light", "dark"] as const;
export const addMonths = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
};
export const sampleRows = (locale: string): Row[] => {
  const c = locale.startsWith("es")
    ? ["salario", "alquiler", "supermercado", "financiado", "tarjeta", "saldo-en-cuenta"]
    : ["salary", "rent", "supermarket", "financed", "card", "account-balance"];
  return [
    { kind: "income", section: "income", category: c[0] as string, plan: 3000, paid: 3000 },
    { kind: "expense", section: "mandatory", category: c[1] as string, plan: 1300, paid: 1300 },
    { kind: "expense", section: "mandatory", category: c[2] as string, plan: 485, paid: 62.98 },
    { kind: "expense", section: "debts", category: c[3] as string, plan: 41.1, paid: 41.1, monthly: 41.1, count: 3, paidCount: 2, startDate: "2026-11-15", tin: null, tae: null },
    { kind: "expense", section: "cards", category: c[4] as string, plan: 110, paid: 60 },
    { kind: "balance", section: "balance", category: c[5] as string, plan: 0, paid: 1251.61 },
  ];
};
export const monthLabel = (month: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${month}-01T00:00:00Z`));
