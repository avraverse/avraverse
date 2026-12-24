import { ShoppingError } from "./shopping-error";

/** Something to buy, as someone writes it or as a suggestion adds it. */
export interface NewShoppingItem {
  /** The pantry item it refills, or null when the family has never had it. */
  readonly pantryItemId: string | null;
  readonly name: string;
  /** A category key of the pantry. It also decides which helpers see it. */
  readonly category: string;
  readonly unit: string | null;
  readonly quantity: number;
}

export interface ShoppingItem extends NewShoppingItem {
  readonly id: string;
  /** In the trolley. The stock changes only when the shopping is finished. */
  readonly ticked: boolean;
}

export const checkQuantity = (quantity: number): number => {
  if (!(quantity > 0 && Number.isFinite(quantity))) throw new ShoppingError("quantity-not-positive");
  return quantity;
};

export const newShoppingItem = (input: NewShoppingItem): NewShoppingItem => {
  const name = input.name.trim();
  if (!name) throw new ShoppingError("item-name-missing");
  return {
    ...input,
    name,
    unit: input.unit?.trim() || null,
    quantity: checkQuantity(input.quantity),
  };
};

/** The suggestions that nobody has put on the list yet. */
export const notOnTheList = <T extends Pick<NewShoppingItem, "pantryItemId" | "name">>(
  suggestions: readonly T[],
  list: readonly Pick<ShoppingItem, "pantryItemId" | "name">[],
): T[] => {
  const ids = new Set(list.map(({ pantryItemId }) => pantryItemId));
  const names = new Set(list.map(({ name }) => name.toLowerCase()));
  return suggestions.filter(
    ({ pantryItemId, name }) =>
      !(pantryItemId !== null && ids.has(pantryItemId)) && !names.has(name.toLowerCase()),
  );
};
