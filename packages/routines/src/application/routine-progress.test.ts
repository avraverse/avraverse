import { describe, expect, it } from "vitest";
import { Routine } from "../domain";
import { completeStep, localDate, restoreProgress } from "./routine-progress";
import type { RoutineProgressStore } from "./routine-progress-store";

const morningRoutine = () =>
  Routine.create({
    name: "Morning",
    steps: [
      { id: "wake-up", word: "Wake up", emoji: "⏰" },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      { id: "eat-breakfast", word: "Eat breakfast", emoji: "🥣" },
    ],
  });

/** Remembers one list of ids per date, like a real store would. */
const inMemoryStore = (saved: Record<string, readonly string[]> = {}) => {
  const days = new Map(Object.entries(saved));
  const store: RoutineProgressStore = {
    load: (date) => days.get(date) ?? [],
    save: (date, ids) => {
      days.set(date, [...ids]);
    },
  };
  return { store, days };
};

const TODAY = "2026-12-10";
const YESTERDAY = "2026-12-09";

describe("restoreProgress", () => {
  it("brings back the steps saved for today", () => {
    const { store } = inMemoryStore({ [TODAY]: ["wake-up", "brush-teeth"] });

    const routine = restoreProgress(morningRoutine(), store, TODAY);

    expect(routine.progress).toEqual({ completed: 2, total: 4 });
    expect(routine.steps.filter((s) => s.isCompleted).map((s) => s.id)).toEqual([
      "wake-up",
      "brush-teeth",
    ]);
  });

  it("starts a new day at 0", () => {
    const { store } = inMemoryStore({ [YESTERDAY]: ["wake-up", "brush-teeth"] });

    const routine = restoreProgress(morningRoutine(), store, TODAY);

    expect(routine.progress).toEqual({ completed: 0, total: 4 });
  });

  it("ignores saved steps that are not in the routine", () => {
    const { store } = inMemoryStore({ [TODAY]: ["wake-up", "feed-the-dragon"] });

    const routine = restoreProgress(morningRoutine(), store, TODAY);

    expect(routine.progress).toEqual({ completed: 1, total: 4 });
  });
});

describe("completeStep", () => {
  it("completes the step and saves the completed steps for that date", () => {
    const { store, days } = inMemoryStore();

    const once = completeStep(morningRoutine(), "wake-up", store, TODAY);
    const twice = completeStep(once, "brush-teeth", store, TODAY);

    expect(twice.progress).toEqual({ completed: 2, total: 4 });
    expect(days.get(TODAY)).toEqual(["wake-up", "brush-teeth"]);
  });
});

describe("localDate", () => {
  it("formats the local calendar day as YYYY-MM-DD, zero-padded", () => {
    expect(localDate(new Date(2026, 2, 5, 12, 0))).toBe("2026-03-05");
  });

  it("uses local time, not UTC, just after midnight", () => {
    expect(localDate(new Date(2026, 11, 10, 0, 30))).toBe("2026-12-10");
  });
});
