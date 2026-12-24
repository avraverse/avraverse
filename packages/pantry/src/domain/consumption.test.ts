import { describe, expect, it } from "vitest";
import { consumptionByCategory, mostConsumed } from "./consumption";

const items = [
  { id: "milk", name: "Milk", category: "frescos" as const },
  { id: "eggs", name: "Eggs", category: "frescos" as const },
  { id: "soap", name: "Soap", category: "higiene" as const },
];
const used = (itemId: string, quantity: number) => ({ itemId, quantity, date: "2026-05-04" });
const consumptions = [used("eggs", 2), used("milk", 1), used("soap", 4), used("milk", 2)];

describe("mostConsumed", () => {
  it("adds up each item, the most consumed first", () => {
    expect(mostConsumed(items, consumptions)).toEqual([
      { name: "Soap", total: 4 },
      { name: "Milk", total: 3 },
      { name: "Eggs", total: 2 },
    ]);
  });

  it("keeps only as many as asked", () => {
    expect(mostConsumed(items, consumptions, 1)).toEqual([{ name: "Soap", total: 4 }]);
  });
});

describe("consumptionByCategory", () => {
  it("adds up each category, the most consumed first", () => {
    expect(consumptionByCategory(items, consumptions)).toEqual([
      { category: "frescos", total: 5 },
      { category: "higiene", total: 4 },
    ]);
  });
});
