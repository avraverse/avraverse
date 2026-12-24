import { describe, expect, it } from "vitest";
import { itemDetails, PantryItem } from "./pantry-item";

const details = {
  name: "Milk",
  category: "frescos",
  brand: null,
  unit: null,
  stock: 2,
  minStock: 2,
  price: 1.5,
  expiresAt: null,
};
const milk = new PantryItem({
  ...details,
  category: "frescos",
  id: "milk",
  barcode: null,
  addedAt: "2026-05-01T00:00:00Z",
});

describe("itemDetails", () => {
  it("trims the texts and turns blank ones into null", () => {
    const tidy = itemDetails({ ...details, name: " Milk ", brand: "  ", unit: " L " });
    expect(tidy).toMatchObject({ name: "Milk", brand: null, unit: "L" });
  });

  it("rejects an item with no name", () => {
    expect(() => itemDetails({ ...details, name: "  " })).toThrow("item-name-missing");
  });

  it("rejects an unknown category", () => {
    expect(() => itemDetails({ ...details, category: "toys" })).toThrow("category-unknown");
  });
});

describe("PantryItem", () => {
  it("consumes one unit and leaves the original as it was", () => {
    expect(milk.consumeOne().stock).toBe(1);
    expect(milk.stock).toBe(2);
  });

  it("cannot consume what is not there", () => {
    expect(() => milk.consumeOne().consumeOne().consumeOne()).toThrow("out-of-stock");
  });

  it("is low on stock only below the minimum", () => {
    expect(milk.isLowStock).toBe(false);
    expect(milk.consumeOne().isLowStock).toBe(true);
    expect(milk.consumeOne().restock(1).isLowStock).toBe(false);
  });

  it("is never low on stock without a minimum", () => {
    expect(new PantryItem({ ...milk, stock: 0, minStock: 0 }).isLowStock).toBe(false);
  });
});
