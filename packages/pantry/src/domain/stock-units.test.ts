import { describe, expect, it } from "vitest";
import { baseUnits, convertUnit, detectPack, lowStockThresholdPacks, packDelta, remainingAfter, withPack } from "./stock-units";

describe("stock units", () => {
  it("converts kg/g and l/ml, never across kinds", () => {
    expect(convertUnit(1, "kg", "g")).toBe(1000);
    expect(convertUnit(500, "g", "kg")).toBe(0.5);
    expect(convertUnit(1.5, "l", "ml")).toBe(1500);
    expect(convertUnit(250, "ml", "l")).toBe(0.25);
    expect(convertUnit(3, "piece", "g")).toBeNull();
  });
  it("reads pack size from ticket names", () => {
    expect(detectPack("24 Huevos Frescos")).toEqual({ amount: 24, measure: "piece" });
    expect(detectPack("Burger M Va/Ce 500g")).toEqual({ amount: 500, measure: "g" });
    expect(detectPack("Coca Cola Zero 4l")).toEqual({ amount: 4000, measure: "ml" });
    expect(detectPack("Salchichon 4pack")).toEqual({ amount: 4, measure: "piece" });
    expect(detectPack("Leche 6 x 330ml")).toEqual({ amount: 1980, measure: "ml" });
    expect(detectPack("Banana")).toBeNull();
  });
  it("24 eggs, spend 3, 21 left; undo restores exactly", () => {
    const pack = { amount: 24, measure: "piece" } as const;
    expect(baseUnits(1, pack)).toBe(24);
    expect(packDelta(3, pack)).toBe(0.125);
    expect(remainingAfter(1, 3, pack)).toBe(21);
    expect(baseUnits(1 - packDelta(3, pack) + packDelta(3, pack), pack)).toBe(24);
    expect(lowStockThresholdPacks(pack)).toBe(0.25); // 6 eggs
  });
  it("withPack keeps purchase qty/price per pack", () => {
    const line = withPack({ name: "24 Huevos Frescos", qty: 1, unit: "", price: 3.6, category: "frescos" as const });
    expect(line).toMatchObject({ qty: 1, price: 3.6, packAmount: 24, packMeasure: "piece" });
  });
});
