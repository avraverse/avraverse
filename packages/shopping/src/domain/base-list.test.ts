import { describe, expect, it } from "vitest";
import { type BaseListItem, missingFromBaseList, type Restock, suggestBaseList } from ".";

const now = new Date("2026-12-02T12:00:00Z");
const bought = (pantryItemId: string, ...restocks: [date: string, quantity: number][]): Restock[] =>
  restocks.map(([date, quantity]) => ({ pantryItemId, quantity, date: `${date}T12:00:00Z` }));

describe("suggestBaseList", () => {
  it("suggests what was bought in 3 of the last 4 months, with a usual month's amount", () => {
    const milk = bought("milk", ["2026-09-01", 4], ["2026-10-05", 2], ["2026-10-20", 3], ["2026-11-30", 4]);
    // 4, 5 and 4 is 13 in 3 months.
    expect(suggestBaseList(milk, [], now)).toEqual([{ pantryItemId: "milk", quantity: 5 }]);
  });

  it("counts months, not purchases", () => {
    const party = bought("coke", ["2026-11-01", 2], ["2026-11-08", 2], ["2026-11-15", 2]);
    const old = bought("jam", ["2026-08-31", 1], ["2026-10-01", 1], ["2026-11-01", 1]);
    expect(suggestBaseList([...party, ...old], [], now)).toEqual([]);
  });

  it("leaves out what is already on the list, and works across a new year", () => {
    const january = new Date("2027-01-10T12:00:00Z");
    const milk = bought("milk", ["2026-10-01", 1], ["2026-12-01", 1], ["2027-01-02", 1]);
    expect(suggestBaseList(milk, [], january)).toHaveLength(1);
    expect(suggestBaseList(milk, [{ pantryItemId: "milk" }], january)).toEqual([]);
  });
});

describe("missingFromBaseList", () => {
  const base = (pantryItemId: string, quantity: number, stock: number): BaseListItem => ({
    pantryItemId,
    name: pantryItemId,
    category: "despensa",
    unit: null,
    quantity,
    stock,
  });

  it("buys only what is missing, in whole units", () => {
    const list = missingFromBaseList([base("rice", 3, 1), base("flour", 2, 0.8), base("salt", 1, 1)]);
    expect(list).toEqual([
      { pantryItemId: "rice", name: "rice", category: "despensa", unit: null, quantity: 2 },
      { pantryItemId: "flour", name: "flour", category: "despensa", unit: null, quantity: 2 },
    ]);
  });
});
