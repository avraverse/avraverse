import { describe, expect, it } from "vitest";
import { anItem, FAMILY, inMemoryPorts } from "./in-memory-ports";
import { getPantryStats, getShoppingList } from "./pantry-reports";

const now = new Date("2026-05-20T12:00:00Z");
const setUp = () => {
  const ports = inMemoryPorts({
    items: [
      anItem({ id: "milk", stock: 1, minStock: 2, category: "frescos" }),
      anItem({ id: "rice", stock: 9 }),
    ],
  });
  ports.saved.consumptions.push(
    { itemId: "rice", quantity: 5, date: "2026-04-30T12:00:00Z" },
    { itemId: "rice", quantity: 5, date: "2026-05-10T12:00:00Z" },
    { itemId: "milk", quantity: 90, date: "2026-03-01T12:00:00Z" },
  );
  return ports;
};

describe("getShoppingList", () => {
  it("looks at the last 30 days only", async () => {
    const list = await getShoppingList(setUp(), FAMILY, now);
    expect(list.map(({ item, quantity }) => [item.id, quantity])).toEqual([
      // The old consumption does not count, so it goes up to twice the minimum.
      ["milk", 3],
      // 10 in 20 days is 15 in 30 days, and there are 9.
      ["rice", 6],
    ]);
  });
});

describe("getPantryStats", () => {
  it("counts the items, this month's consumption and the totals of all time", async () => {
    expect(await getPantryStats(setUp(), FAMILY, now)).toEqual({
      itemCount: 2,
      lowStockCount: 1,
      consumptionsThisMonth: 1,
      mostConsumed: [
        { name: "milk", total: 90 },
        { name: "rice", total: 10 },
      ],
      byCategory: [
        { category: "frescos", total: 90 },
        { category: "despensa", total: 10 },
      ],
    });
  });
});
