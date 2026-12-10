import { describe, expect, it } from "vitest";
import { LocalStorageRoutineProgressStore } from "./local-storage-routine-progress-store";

/** Minimal Map-backed Storage, so these tests need no DOM. */
const memoryStorage = (): Storage => {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
};

const KEY = "test.progress";

describe("LocalStorageRoutineProgressStore", () => {
  it("returns the steps saved for the same date", () => {
    const storage = memoryStorage();
    new LocalStorageRoutineProgressStore(storage, KEY).save("2026-12-10", [
      "wake-up",
      "brush-teeth",
    ]);

    const loaded = new LocalStorageRoutineProgressStore(storage, KEY).load("2026-12-10");

    expect(loaded).toEqual(["wake-up", "brush-teeth"]);
  });

  it("returns nothing for another date", () => {
    const store = new LocalStorageRoutineProgressStore(memoryStorage(), KEY);
    store.save("2026-12-09", ["wake-up"]);

    expect(store.load("2026-12-10")).toEqual([]);
  });

  it("returns nothing when nothing was saved", () => {
    const store = new LocalStorageRoutineProgressStore(memoryStorage(), KEY);

    expect(store.load("2026-12-10")).toEqual([]);
  });

  it.each([
    ["not JSON", "{oops"],
    ["wrong shape", JSON.stringify({ date: "2026-12-10", completedStepIds: "wake-up" })],
    ["non-string ids", JSON.stringify({ date: "2026-12-10", completedStepIds: [1, 2] })],
  ])("returns nothing when the stored value is corrupt (%s)", (_case, raw) => {
    const storage = memoryStorage();
    storage.setItem(KEY, raw);

    expect(new LocalStorageRoutineProgressStore(storage, KEY).load("2026-12-10")).toEqual([]);
  });
});
