import { describe, expect, it } from "vitest";
import { importTicket, type TicketLine } from "./import-ticket";
import { anItem, FAMILY, inMemoryPorts } from "./in-memory-ports";

const line = (name: string, qty: number, price: number): TicketLine => ({
  name,
  qty,
  price,
  category: "despensa",
});
const setUp = () => inMemoryPorts({ items: [anItem({ id: "milk", name: "Milk", stock: 1 })] });

describe("importTicket", () => {
  it("adds stock to a known item and creates the others", async () => {
    const ports = setUp();
    const result = await importTicket(ports, FAMILY, [line("MILK", 2, 1.5), line("Bread", 1, 1)]);
    expect(result).toEqual({ imported: 2 });
    expect(ports.stored.get("milk")).toMatchObject({ stock: 3, price: 1.5 });
    expect(ports.stored.get("bread")).toMatchObject({ stock: 1, price: 1 });
    expect(ports.saved.restocks).toEqual([
      { itemId: "milk", quantity: 2 },
      { itemId: "bread", quantity: 1 },
    ]);
  });

  it("adds up the same product on two lines of one ticket", async () => {
    const ports = setUp();
    await importTicket(ports, FAMILY, [line("Bread", 1, 1), line("Bread", 2, 1)]);
    expect(ports.stored.get("bread")?.stock).toBe(3);
  });

  it("counts the ticket as one purchase in the budget", async () => {
    const ports = setUp();
    await importTicket(ports, FAMILY, [line("Milk", 2, 75), line("Bread", 1, 120)]);
    expect(ports.saved.tickets).toHaveLength(1);
    expect(ports.saved.tickets[0]).toMatchObject({
      total: 270,
      lines: [
        { itemId: "milk", total: 150 },
        { itemId: "bread", total: 120 },
      ],
    });
  });

  it("skips the lines that cannot be saved", async () => {
    const ports = setUp();
    ports.failOn("items.add");
    const result = await importTicket(ports, FAMILY, [line("Milk", 1, 1), line("Bread", 1, 1)]);
    expect(result.imported).toBe(1);
  });

  it("saves no purchase when no line was saved", async () => {
    const ports = setUp();
    ports.failOn("items.add");
    expect(await importTicket(ports, FAMILY, [line("Bread", 1, 1)])).toEqual({ imported: 0 });
    expect(ports.saved.tickets).toEqual([]);
  });

  it("keeps the import when the purchase cannot be saved, and says why", async () => {
    const ports = setUp();
    ports.failOn("purchases.addTicket");
    const result = await importTicket(ports, FAMILY, [line("Milk", 1, 1)]);
    expect(result.imported).toBe(1);
    expect(result.purchaseError).toBeInstanceOf(Error);
  });

  it("imports nothing when the family's items cannot be read, so none is duplicated", async () => {
    const ports = setUp();
    ports.failOn("items.list");
    await expect(importTicket(ports, FAMILY, [line("Milk", 1, 1)])).rejects.toThrow(
      "items.list failed",
    );
    expect(ports.stored.size).toBe(1);
  });
});
