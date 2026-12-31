import type { ParsedTicketItem } from "./ticket-parser";

/** Base measures stock can be spent in, one egg / gram / millilitre at a time. */
export type StockMeasure = "piece" | "g" | "ml";
export interface PackInfo { readonly amount: number; readonly measure: StockMeasure }
export type StockUnit = StockMeasure | "kg" | "l" | "ud";

const FACTOR: Record<string, { measure: StockMeasure; factor: number }> = {
  piece: { measure: "piece", factor: 1 }, ud: { measure: "piece", factor: 1 },
  uds: { measure: "piece", factor: 1 }, unit: { measure: "piece", factor: 1 },
  units: { measure: "piece", factor: 1 }, pc: { measure: "piece", factor: 1 },
  g: { measure: "g", factor: 1 }, gr: { measure: "g", factor: 1 },
  kg: { measure: "g", factor: 1000 }, kilo: { measure: "g", factor: 1000 },
  ml: { measure: "ml", factor: 1 }, cl: { measure: "ml", factor: 10 },
  l: { measure: "ml", factor: 1000 }, litro: { measure: "ml", factor: 1000 },
  litros: { measure: "ml", factor: 1000 },
};
export const tidyAmount = (v: number) => Math.round(v * 1e6) / 1e6;
/** 1 kg -> 1000 g, 1.5 l -> 1500 ml; null across kinds (grams are not pieces). */
export const convertUnit = (amount: number, from: string, to: string): number | null => {
  const a = FACTOR[from.toLowerCase()], b = FACTOR[to.toLowerCase()];
  return a && b && a.measure === b.measure ? tidyAmount((amount * a.factor) / b.factor) : null;
};
export const toBase = (amount: number, unit: string): PackInfo | null => {
  const f = FACTOR[unit.toLowerCase()];
  return f ? { amount: tidyAmount(amount * f.factor), measure: f.measure } : null;
};

const num = (s: string | undefined) => Number((s ?? "0").replace(",", "."));
/**
 * What one purchased pack contains, read from its name: "24 Huevos Frescos" is
 * 24 pieces (not 1), "Burger 500g" is 500 g, "Coca Cola 4l" is 4000 ml,
 * "Salchichon 4pack" / "Pack 6" are pieces, "6 x 330ml" is 1980 ml.
 */
export const detectPack = (name: string): PackInfo | null => {
  const n = ` ${name.toLowerCase().replace(/\s+/g, " ")} `;
  let m = n.match(/(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b/);
  if (m) { const one = toBase(num(m[2]), m[3] ?? ""); return one && { ...one, amount: tidyAmount(one.amount * num(m[1])) }; }
  m = n.match(/(\d+(?:[.,]\d+)?)\s*(kg|ml|cl|g|l)\b/);
  if (m) return toBase(num(m[1]), m[2] ?? "");
  m = n.match(/^\s*(\d+)\s+(huevos?|eggs?|uova|oeufs?|œufs?|ovos?|eier)\b/);
  if (m) return { amount: num(m[1]), measure: "piece" };
  m = n.match(/\b(\d+)\s*-?\s*pack\b/) ?? n.match(/\bpack\s*(?:de\s*)?(\d+)\b/) ??
      n.match(/\b(\d+)\s*(?:ud|uds|unidades|units?|pcs?)\b/);
  if (m) return { amount: num(m[1]), measure: "piece" };
  return null;
};

/** Adds pack info to a ticket line; qty/price stay per purchased pack for the budget. */
export const withPack = <T extends ParsedTicketItem>(item: T): T => {
  const pack = detectPack(item.name) ??
    (item.unit && !["ud", "uds", ""].includes(item.unit.toLowerCase()) ? toBase(1, item.unit) : null);
  return pack && pack.amount > 0 ? { ...item, packAmount: pack.amount, packMeasure: pack.measure } : item;
};

/** Stock is counted in packs; this is how much that is in spendable base units. */
export const baseUnits = (stockPacks: number, pack: PackInfo | null): number =>
  tidyAmount(pack ? stockPacks * pack.amount : stockPacks);
/** Spending 3 eggs from a 24-pack lowers pack stock by 3/24. */
export const packDelta = (baseAmount: number, pack: PackInfo | null): number =>
  tidyAmount(pack ? baseAmount / pack.amount : baseAmount);
/** Warn at a quarter pack left: 6 of 24 eggs, 250 g of a kilo. */
export const lowStockThresholdPacks = (pack: PackInfo | null): number => (pack ? 0.25 : 0);
export const remainingAfter = (stockPacks: number, spendBase: number, pack: PackInfo | null): number =>
  Math.max(0, tidyAmount(baseUnits(stockPacks, pack) - spendBase));
