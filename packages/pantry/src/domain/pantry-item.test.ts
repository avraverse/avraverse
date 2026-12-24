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
  it("uses some or adds more, and leaves the item it came from as it was", () => {
    expect(milk.changeStock(-1).stock).toBe(1);
    expect(milk.changeStock(3).stock).toBe(5);
    expect(milk.stock).toBe(2);
  });

  it("leaves nothing when more is used than there is", () => {
    expect(milk.changeStock(-5).stock).toBe(0);
  });

  it("cannot use what is not there", () => {
    expect(() => milk.changeStock(-2).changeStock(-1)).toThrow("out-of-stock");
  });

  it("is low on stock only below the minimum", () => {
    expect(milk.isLowStock).toBe(false);
    expect(milk.changeStock(-1).isLowStock).toBe(true);
    expect(milk.changeStock(-1).changeStock(1).isLowStock).toBe(false);
  });

  it("is never low on stock without a minimum", () => {
    expect(new PantryItem({ ...milk, stock: 0, minStock: 0 }).isLowStock).toBe(false);
  });
});
