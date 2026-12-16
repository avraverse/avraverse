import { describe, expect, it } from "vitest";
import { Routine } from "../../domain";
import { LocalStorageRoutineProgressStore } from "./local-storage-routine-progress-store";
import { LocalStorageRoutineStore } from "./local-storage-routine-store";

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

const KEY = "test.routine";

const morningRoutine = () =>
  Routine.create({
    name: "Morning",
    steps: [
      { id: "wake-up", word: "Wake up", emoji: "⏰" },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
    ],
  });

describe("LocalStorageRoutineStore", () => {
  it("returns the saved routine, with its name and steps in order", () => {
    const storage = memoryStorage();
    const edited = morningRoutine()
      .moveStep("get-dressed", 0)
      .addStep({ id: "wash-hands", word: "Wash hands", emoji: "🧼" });
    new LocalStorageRoutineStore(storage, KEY).save(edited);

    const loaded = new LocalStorageRoutineStore(storage, KEY).load();

    expect(loaded?.name).toBe("Morning");
    expect(loaded?.steps).toEqual([
      { id: "get-dressed", word: "Get dressed", emoji: "👕", isCompleted: false },
      { id: "wake-up", word: "Wake up", emoji: "⏰", isCompleted: false },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", isCompleted: false },
      { id: "wash-hands", word: "Wash hands", emoji: "🧼", isCompleted: false },
    ]);
  });

  it("keeps what each step is for, and loads steps without one", () => {
    const storage = memoryStorage();
    const routine = Routine.create({
      name: "Morning",
      steps: [
        { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose: "keep your smile clean" },
        { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      ],
    });
    new LocalStorageRoutineStore(storage, KEY).save(routine);

    const loaded = new LocalStorageRoutineStore(storage, KEY).load();

    expect(loaded?.steps.map((step) => step.purpose)).toEqual(["keep your smile clean", undefined]);
    expect(storage.getItem(KEY)).not.toContain('"purpose":null');
  });

  it("returns nothing when nothing was saved", () => {
    expect(new LocalStorageRoutineStore(memoryStorage(), KEY).load()).toBeUndefined();
  });

  it("stores no ticks", () => {
    const storage = memoryStorage();
    new LocalStorageRoutineStore(storage, KEY).save(morningRoutine().complete("wake-up"));

    const raw = storage.getItem(KEY) ?? "";

    expect(raw).not.toBe("");
    expect(raw).not.toContain("isCompleted");
    expect(new LocalStorageRoutineStore(storage, KEY).load()?.progress).toEqual({
      completed: 0,
      total: 3,
    });
  });

  const step = { id: "wake-up", word: "Wake up", emoji: "⏰" };
  it.each([
    ["not JSON", "{oops"],
    ["wrong shape", JSON.stringify({ name: "Morning", steps: "wake-up" })],
    ["no name", JSON.stringify({ steps: [step] })],
    ["a step without emoji", JSON.stringify({ name: "Morning", steps: [{ id: "a", word: "A" }] })],
    [
      "non-string fields",
      JSON.stringify({ name: "Morning", steps: [{ id: 1, word: "A", emoji: "⭐" }] }),
    ],
    [
      "a non-string purpose",
      JSON.stringify({ name: "Morning", steps: [{ ...step, purpose: 7 }] }),
    ],
    [
      "a purpose that names its step",
      JSON.stringify({ name: "Morning", steps: [{ ...step, purpose: "wake gently" }] }),
    ],
    ["duplicate step ids", JSON.stringify({ name: "Morning", steps: [step, step] })],
  ])("returns nothing when the stored value is broken (%s)", (_case, raw) => {
    const storage = memoryStorage();
    storage.setItem(KEY, raw);

    expect(new LocalStorageRoutineStore(storage, KEY).load()).toBeUndefined();
  });

  it("keeps the routine apart from the saved ticks (default keys)", () => {
    const storage = memoryStorage();
    const progress = new LocalStorageRoutineProgressStore(storage);
    progress.save("2026-12-16", ["wake-up"]);

    new LocalStorageRoutineStore(storage).save(morningRoutine());

    expect(progress.load("2026-12-16")).toEqual(["wake-up"]);
    expect(new LocalStorageRoutineStore(storage).load()?.name).toBe("Morning");
  });
});
