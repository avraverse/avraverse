import { type Category, DEFAULT_CATEGORY } from "./category";

export interface ParsedTicketItem {
  name: string;
  qty: number;
  unit: string;
  price: number;
  category: Category;
  brand?: string;
}

/** Reads the text of one shop's tickets. */
export interface TicketParser {
  store: string;
  canParse: (input: { filename?: string; text?: string }) => boolean;
  parse: (input: { text?: string }) => Promise<ParsedTicketItem[]>;
}

export type CategoryKeywords = ReadonlyArray<readonly [readonly string[], Category]>;

/** The category of the first keyword that the name contains. */
export const categoryFromKeywords = (name: string, keywords: CategoryKeywords): Category => {
  const upper = name.toUpperCase();
  return (
    keywords.find(([words]) => words.some((word) => upper.includes(word)))?.[1] ?? DEFAULT_CATEGORY
  );
};
