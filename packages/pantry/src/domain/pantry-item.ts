import { type Category, isCategory } from "./category";
import { PantryError } from "./pantry-error";
import type { PackInfo } from "./stock-units";

/** What a family member writes about an item. */
export interface ItemDetails {
  readonly name: string;
  readonly category: Category;
  readonly brand: string | null;
  readonly unit: string | null;
  readonly stock: number;
  /** Below this the item is low on stock; 0 turns the warning off. */
  readonly minStock: number;
  readonly price: number;
  /** ISO date and time, or null when it does not expire. */
  readonly expiresAt: string | null;
}

/** Tidies up the details, and rejects an item with no name or with an unknown category. */
export const itemDetails = (
  input: Omit<ItemDetails, "category"> & { category: string },
): ItemDetails => {
  const name = input.name.trim();
  if (!name) throw new PantryError("item-name-missing");
  if (!isCategory(input.category)) throw new PantryError("category-unknown");
  return {
    ...input,
    name,
    category: input.category,
    brand: input.brand?.trim() || null,
    unit: input.unit?.trim() || null,
  };
};

export interface PantryItemProps extends ItemDetails {
  /** What one pack contains, when known: stock is in packs, spend in base units. */
  readonly pack?: PackInfo | null;
  readonly id: string;
  readonly barcode: string | null;
  readonly addedAt: string;
}

export const isLowStock = ({ stock, minStock }: Pick<ItemDetails, "stock" | "minStock">): boolean =>
  minStock > 0 && stock < minStock;

/** Something the family keeps at home, and how much of it is left. */
export class PantryItem implements PantryItemProps {
  readonly id: string;
  readonly name: string;
  readonly category: Category;
  readonly brand: string | null;
  readonly unit: string | null;
  readonly stock: number;
  readonly minStock: number;
  readonly price: number;
  readonly expiresAt: string | null;
  readonly barcode: string | null;
  readonly addedAt: string;
  readonly pack: PackInfo | null;

  /** Takes saved values as they are; `itemDetails` checks new ones. */
  constructor(props: PantryItemProps) {
    this.id = props.id;
    this.name = props.name;
    this.category = props.category;
    this.brand = props.brand;
    this.unit = props.unit;
    this.stock = props.stock;
    this.minStock = props.minStock;
    this.price = props.price;
    this.expiresAt = props.expiresAt;
    this.barcode = props.barcode;
    this.addedAt = props.addedAt;
    this.pack = props.pack ?? null;
  }

  get isLowStock(): boolean {
    return isLowStock(this);
  }

  /** Uses some (below zero) or adds more. Using more than there is leaves nothing. */
  changeStock(quantity: number): PantryItem {
    if (quantity < 0 && this.stock === 0) throw new PantryError("out-of-stock");
    return new PantryItem({ ...this, stock: Math.max(0, this.stock + quantity) });
  }
}
