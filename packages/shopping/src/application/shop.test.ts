import { describe, expect, it } from "vitest";
import {
  addBaseListToShopping,
  addShoppingItems,
  type BaseListRepository,
  getBaseListSuggestions,
  saveBaseListItem,
  type ShoppingListRepository,
} from ".";
import type { BaseListItem, NewShoppingItem } from "../domain";

const rice: BaseListItem = {
  pantryItemId: "rice",
  name: "Rice",
  category: "despensa",
  unit: null,
  quantity: 3,
  stock: 1,
};

const setUp = (base: BaseListItem[]) => {
  const added: NewShoppingItem[] = [];
  const saved: [string, number][] = [];
  const shoppingList = {
    add: async (_: string, items: readonly NewShoppingItem[]) => void added.push(...items),
  } as Partial<ShoppingListRepository> as ShoppingListRepository;
  const baseList = {
    list: async () => base,
    save: async (_: string, id: string, quantity: number) => void saved.push([id, quantity]),
  } as Partial<BaseListRepository> as BaseListRepository;
  return { shoppingList, baseList, added, saved };
};

describe("shopping", () => {
  it("fills the list with what is missing from the base list", async () => {
    const ports = setUp([rice, { ...rice, pantryItemId: "salt", stock: 3 }]);
    expect(await addBaseListToShopping(ports, "moons")).toBe(1);
    expect(ports.added.map(({ name, quantity }) => [name, quantity])).toEqual([["Rice", 2]]);
  });

  it("checks what a person writes before saving it", async () => {
    const { shoppingList, baseList, added, saved } = setUp([]);
    const item = { pantryItemId: null, name: "", category: "despensa", unit: null, quantity: 1 };
    await expect(addShoppingItems(shoppingList, "moons", [item])).rejects.toThrow("item-name-missing");
    await expect(
      saveBaseListItem(baseList, "moons", { pantryItemId: "rice", quantity: 0 }),
    ).rejects.toThrow("quantity-not-positive");
    expect([added, saved]).toEqual([[], []]);
  });

  it("suggests from the last four months of history", async () => {
    let asked: Date | undefined;
    const history = {
      restocks: async (_: string, since: Date) => {
        asked = since;
        return ["2026-10-01", "2026-11-01", "2026-12-01"].map((date) => ({
          pantryItemId: "milk",
          quantity: 2,
          date,
        }));
      },
    };
    const { baseList } = setUp([rice]);
    const now = new Date("2026-12-24T12:00:00Z");
    expect(await getBaseListSuggestions({ baseList, history }, "moons", now)).toEqual([
      { pantryItemId: "milk", quantity: 2 },
    ]);
    expect(asked?.toISOString()).toBe("2026-09-01T00:00:00.000Z");
  });
});
