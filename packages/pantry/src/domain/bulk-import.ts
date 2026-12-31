import { CATEGORIES, type Category, DEFAULT_CATEGORY, isCategory } from "./category";
import { withPack } from "./stock-units";
import type { ParsedTicketItem } from "./ticket-parser";

/** One receipt ready for preview: where it came from, when, and its lines. */
export interface BulkReceipt {
  sourceName: string;
  store: string;
  purchasedOn: string; // YYYY-MM-DD
  lines: ParsedTicketItem[];
  errors: BulkRowError[];
  fingerprint: string;
  duplicateOf?: string;
}

export interface BulkRowError {
  row: number;
  text: string;
  reason: "missing-name" | "bad-quantity" | "bad-price" | "unknown-category" | "unparsed";
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const CATEGORY_ALIASES: Record<string, Category> = {
  despensa: "despensa",
  pantry: "despensa",
  higiene: "higiene",
  hygiene: "higiene",
  bebe: "bebe",
  baby: "bebe",
  limpieza: "limpieza",
  cleaning: "limpieza",
  frescos: "frescos",
  fresh: "frescos",
  "fresh food": "frescos",
  farmacia: "farmacia",
  pharmacy: "farmacia",
};

export const categoryFromAlias = (value: string): Category | undefined =>
  isCategory(norm(value)) ? (norm(value) as Category) : CATEGORY_ALIASES[norm(value)];

const UNIT_ALIASES: Record<string, string> = {
  ud: "ud",
  uds: "ud",
  unidad: "ud",
  unidades: "ud",
  unit: "ud",
  units: "ud",
  pc: "ud",
  pcs: "ud",
  kg: "kg",
  kilo: "kg",
  kilos: "kg",
  g: "g",
  gr: "g",
  l: "l",
  litro: "l",
  litros: "l",
  ml: "ml",
  pack: "pack",
};

export const unitFromAlias = (value: string): string =>
  UNIT_ALIASES[norm(value)] ?? (norm(value) || "ud");

/** "1.234,56" / "1,5" / "1.5" / "€2,37" -> number, NaN when unreadable. */
export const parseAmount = (raw: string): number => {
  const cleaned = raw.replace(/[€$\s]/g, "");
  if (!cleaned) return Number.NaN;
  const normalized =
    cleaned.includes(",") && cleaned.includes(".")
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(",", ".");
  return Number(normalized);
};

const HEADERS: Record<string, string> = {
  name: "name",
  producto: "name",
  product: "name",
  articulo: "name",
  descripcion: "name",
  description: "name",
  qty: "qty",
  quantity: "qty",
  cantidad: "qty",
  cant: "qty",
  price: "price",
  precio: "price",
  "precio unitario": "price",
  "unit price": "price",
  importe: "price",
  total: "price",
  unit: "unit",
  unidad: "unit",
  category: "category",
  categoria: "category",
  date: "date",
  fecha: "date",
  store: "store",
  tienda: "store",
  supermercado: "store",
  brand: "brand",
  marca: "brand",
};

const splitRow = (line: string, delimiter: string): string[] => {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === delimiter && !quoted) {
      cells.push(current.trim());
      current = "";
    } else current += ch;
  }
  cells.push(current.trim());
  return cells;
};

export const toIsoDate = (raw: string): string | undefined => {
  const value = raw.trim();
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (dmy?.[1] && dmy[2] && dmy[3]) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return undefined;
};

/**
 * Parses a CSV (EN/ES headers, ; or , delimiter, decimal comma). Rows that
 * cannot be read come back as errors, never silently dropped. Rows are grouped
 * into receipts by store+date; defaults fill the rest.
 */
export const parseBulkCsv = (
  text: string,
  defaults: { sourceName: string; store?: string; purchasedOn: string },
): BulkReceipt[] => {
  const rows = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const firstData = rows.findIndex((r) => r.trim() !== "");
  if (firstData < 0) return [];
  const firstRow = rows[firstData] ?? "";
  const delimiter = (firstRow.match(/;/g)?.length ?? 0) >= (firstRow.match(/,/g)?.length ?? 0)
    ? ";"
    : ",";
  const headerCells = splitRow(firstRow, delimiter).map((c) => HEADERS[norm(c)]);
  const hasHeader = headerCells.includes("name");
  const columns = hasHeader ? headerCells : ["name", "qty", "price", "category", "unit"];
  const groups = new Map<string, BulkReceipt>();
  const groupFor = (store: string, date: string): BulkReceipt => {
    const key = `${norm(store)}|${date}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        sourceName: defaults.sourceName,
        store,
        purchasedOn: date,
        lines: [],
        errors: [],
        fingerprint: "",
      };
      groups.set(key, group);
    }
    return group;
  };

  rows.slice(firstData + (hasHeader ? 1 : 0)).forEach((line, index) => {
    const rowNumber = firstData + (hasHeader ? 2 : 1) + index;
    if (!line.trim()) return;
    const cells = splitRow(line, delimiter);
    const get = (field: string) => {
      const i = columns.indexOf(field);
      return i >= 0 ? (cells[i] ?? "") : "";
    };
    const store = get("store") || defaults.store || "Import";
    const date = toIsoDate(get("date")) ?? defaults.purchasedOn;
    const group = groupFor(store, date);
    const name = get("name").trim();
    if (!name) {
      group.errors.push({ row: rowNumber, text: line, reason: "missing-name" });
      return;
    }
    const qty = get("qty") ? parseAmount(get("qty")) : 1;
    if (!(qty > 0)) {
      group.errors.push({ row: rowNumber, text: line, reason: "bad-quantity" });
      return;
    }
    const price = get("price") ? parseAmount(get("price")) : 0;
    if (!(price >= 0)) {
      group.errors.push({ row: rowNumber, text: line, reason: "bad-price" });
      return;
    }
    let category: Category = DEFAULT_CATEGORY;
    if (get("category")) {
      const mapped = categoryFromAlias(get("category"));
      if (!mapped) {
        group.errors.push({ row: rowNumber, text: line, reason: "unknown-category" });
        return;
      }
      category = mapped;
    }
    group.lines.push(withPack({
      name,
      qty,
      price,
      category,
      unit: unitFromAlias(get("unit")),
      ...(get("brand") ? { brand: get("brand") } : {}),
    }));
  });

  return [...groups.values()].map((receipt) => ({
    ...receipt,
    fingerprint: receiptFingerprint(receipt),
  }));
};

/** Stable identity of a receipt: store + date + sorted lines. Same ticket, same fingerprint. */
export const receiptFingerprint = (receipt: {
  store: string;
  purchasedOn: string;
  lines: readonly ParsedTicketItem[];
}): string => {
  const lines = receipt.lines
    .map(
      (l) =>
        `${norm(l.name)}|${l.qty}|${l.price.toFixed(2)}|${l.category}|${unitFromAlias(l.unit ?? "ud")}`,
    )
    .sort()
    .join(";");
  const raw = `${norm(receipt.store)}|${receipt.purchasedOn}|${lines}`;
  // FNV-1a 64-bit, hex. Identity only, not security.
  let hash = BigInt("0xcbf29ce484222325");
  for (let i = 0; i < raw.length; i++) {
    hash ^= BigInt(raw.charCodeAt(i));
    hash = (hash * BigInt("0x100000001b3")) & BigInt("0xffffffffffffffff");
  }
  return `fp-${hash.toString(16).padStart(16, "0")}`;
};

/** Marks receipts whose fingerprint repeats inside the batch (first one wins). */
export const markDuplicates = (receipts: BulkReceipt[]): BulkReceipt[] => {
  const seen = new Map<string, string>();
  return receipts.map((receipt) => {
    const first = seen.get(receipt.fingerprint);
    if (first) return { ...receipt, duplicateOf: first };
    seen.set(receipt.fingerprint, receipt.sourceName);
    return receipt;
  });
};

/** Plain text out of an .eml: headers dropped, quoted-printable/base64 bodies decoded best-effort. */
export const textFromEml = (raw: string): string => {
  const bodyStart = raw.search(/\r?\n\r?\n/);
  let body = bodyStart >= 0 ? raw.slice(bodyStart) : raw;
  if (/content-transfer-encoding:\s*quoted-printable/i.test(raw)) {
    body = body
      .replace(/=\r?\n/g, "")
      .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  }
  body = body
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
  return body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
};

export { CATEGORIES };
