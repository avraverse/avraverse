import { describe, expect, it, vi } from "vitest";
import { itemDetails } from "../domain";
import { anItem, FAMILY, inMemoryPorts } from "./in-memory-ports";
import { addItem, consumeItem, restockItem, updateItem } from "./manage-items";

const milk = anItem({ id: "milk", stock: 2, minStock: 2, price: 1.5 });
const setUp = () => ({ ...inMemoryPorts({ items: [milk] }), notifier: { notify: vi.fn() } });
const bread = (price: number) => ({
  ...itemDetails({ ...anItem({ id: "bread", name: "Bread" }), price }),
  barcode: null,
});

describe("addItem", () => {
  it("starts the price history of an item with a price", async () => {
    const ports = setUp();
    await addItem(ports, FAMILY, bread(2));
    expect(ports.stored.get("bread")?.price).toBe(2);
    expect(ports.saved.prices).toEqual([{ itemId: "bread", price: 2 }]);
  });

  it("records no price when there is none", async () => {
    const ports = setUp();
    await addItem(ports, FAMILY, bread(0));
    expect(ports.saved.prices).toEqual([]);
  });

  it("keeps the item when its price cannot be recorded", async () => {
    const ports = setUp();
    ports.failOn("prices.record");
    await addItem(ports, FAMILY, bread(2));
    expect(ports.stored.has("bread")).toBe(true);
  });
});

describe("updateItem", () => {
  it("records the price only when it changes", async () => {
    const ports = setUp();
    await updateItem(ports, FAMILY, "milk", { ...milk, name: "Oat milk" });
    expect(ports.saved.prices).toEqual([]);
    await updateItem(ports, FAMILY, "milk", { ...milk, price: 1.75 });
    expect(ports.saved.prices).toEqual([{ itemId: "milk", price: 1.75 }]);
  });
});

describe("consumeItem", () => {
  it("uses up one unit and warns when the item gets low", async () => {
    const ports = setUp();
    await consumeItem(ports, "milk");
    expect(ports.stored.get("milk")?.stock).toBe(1);
    expect(ports.notifier.notify).toHaveBeenCalledWith(expect.objectContaining({ stock: 1 }));
  });

  it("does not warn while there is enough", async () => {
    const ports = setUp();
    await restockItem(ports.items, "milk");
    await consumeItem(ports, "milk");
    expect(ports.notifier.notify).not.toHaveBeenCalled();
  });

  it("does not warn when nothing was used", async () => {
    const ports = setUp();
    await expect(consumeItem(ports, "gone")).rejects.toThrow("item-not-found");
    expect(ports.notifier.notify).not.toHaveBeenCalled();
  });
});

describe("restockItem", () => {
  it("adds one unit, which is not consumption", async () => {
    const ports = setUp();
    await restockItem(ports.items, "milk");
    expect(ports.stored.get("milk")?.stock).toBe(3);
    expect(ports.saved.consumptions).toEqual([]);
  });
});
