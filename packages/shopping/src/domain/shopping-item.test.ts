import { describe, expect, it } from "vitest";
import { newShoppingItem, ShoppingError } from ".";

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
