import { describe, expect, it } from "vitest";
import { newShoppingItem, notOnTheList, ShoppingError } from ".";

const milk = { pantryItemId: null, name: " Milk ", category: "frescos", unit: " ", quantity: 2 };

describe("newShoppingItem", () => {
  it("tidies up what someone writes", () => {
    expect(newShoppingItem(milk)).toEqual({ ...milk, name: "Milk", unit: null });
  });

  it("needs a name and an amount", () => {
    expect(() => newShoppingItem({ ...milk, name: " " })).toThrow(
      new ShoppingError("item-name-missing"),
    );
    for (const quantity of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => newShoppingItem({ ...milk, quantity })).toThrow(
        new ShoppingError("quantity-not-positive"),
      );
    }
  });
});

describe("notOnTheList", () => {
  it("leaves out what is there already, by product or by name", () => {
    const list = [
      { pantryItemId: "rice", name: "Basmati" },
      { pantryItemId: null, name: "milk" },
    ];
    const suggestions = [
      { pantryItemId: "rice", name: "Rice" },
      { pantryItemId: "milk", name: "Milk" },
      { pantryItemId: null, name: "Bread" },
    ];
    expect(notOnTheList(suggestions, list)).toEqual([suggestions[2]]);
  });
});
