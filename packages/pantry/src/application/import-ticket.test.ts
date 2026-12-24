import { describe, expect, it } from "vitest";
import { importTicket } from "./import-ticket";
import { FAMILY, inMemoryPorts } from "./in-memory-ports";

const now = new Date("2026-05-04T12:00:00Z");
const milk = { name: "Milk", qty: 2, price: 1.5, category: "frescos" } as const;

// What happens to the stock is tested against the real database, in `supabase/tests`.
describe("importTicket", () => {
  it("counts as a purchase of today and says how many lines it had", async () => {
    const { purchases, saved } = inMemoryPorts();
    expect(await importTicket(purchases, FAMILY, [milk, milk], now)).toBe(2);
    expect(saved.tickets).toEqual([{ date: "2026-05-04", lines: [milk, milk] }]);
  });

  it("saves nothing when the ticket is empty", async () => {
    const { purchases, saved } = inMemoryPorts();
    expect(await importTicket(purchases, FAMILY, [], now)).toBe(0);
    expect(saved.tickets).toEqual([]);
  });

  it("leaves out the lines that are not products", async () => {
    const { purchases, saved } = inMemoryPorts();
    const lines = [
      milk,
      { ...milk, name: " " },
      { ...milk, qty: 0 },
      { ...milk, name: "Discount", price: -1 },
      { ...milk, qty: Number.NaN },
    ];
    expect(await importTicket(purchases, FAMILY, lines, now)).toBe(1);
    expect(saved.tickets).toEqual([{ date: "2026-05-04", lines: [milk] }]);
  });

  it("fails as a whole when it cannot be saved", async () => {
    const { purchases, failOn } = inMemoryPorts();
    failOn("purchases.importTicket");
    await expect(importTicket(purchases, FAMILY, [milk], now)).rejects.toThrow(
      "purchases.importTicket failed",
    );
  });
});
