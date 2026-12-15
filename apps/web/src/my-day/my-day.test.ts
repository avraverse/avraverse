// @vitest-environment happy-dom
import {
  completeStep,
  LocalStorageRoutineProgressStore,
  Routine,
  restoreProgress,
} from "@avraverse/routines";
import { beforeEach, describe, expect, it } from "vitest";
import { mountMyDay } from "./index";

const morningRoutine = () =>
  Routine.create({
    name: "Morning",
    steps: [
      { id: "wake-up", word: "Wake up", emoji: "☀️" },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      { id: "breakfast", word: "Breakfast", emoji: "🥣" },
    ],
  });

let screen: HTMLElement;

const stepButtons = () => Array.from(screen.querySelectorAll<HTMLButtonElement>("button[aria-pressed]"));

const stepButton = (word: string): HTMLButtonElement => {
  const button = stepButtons().find((b) => b.textContent?.includes(word));
  if (!button) throw new Error(`No step button for "${word}"`);
  return button;
};

const tap = (word: string) => stepButton(word).click();

const progressText = () =>
  screen.querySelector('[role="status"]')?.textContent?.trim();

describe("My Day screen", () => {
  beforeEach(() => {
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine());
  });

  it("shows each step of the routine in order, with its picture and word", () => {
    const labels = stepButtons().map((b) => b.textContent?.replace(/\s+/g, " ").trim());

    expect(labels).toEqual([
      "☀️ Wake up",
      "🪥 Brush teeth",
      "👕 Get dressed",
      "🥣 Breakfast",
    ]);
  });

  it("starts with 0 of 4 and is not done", () => {
    expect(progressText()).toBe("0 of 4");
    expect(screen.textContent).not.toContain("Done!");
  });

  it("marks a step as completed when the kid taps it", () => {
    tap("Brush teeth");

    expect(stepButton("Brush teeth").getAttribute("aria-pressed")).toBe("true");
    expect(stepButton("Wake up").getAttribute("aria-pressed")).toBe("false");
    expect(progressText()).toBe("1 of 4");
  });

  it("shows 2 of 4 after two steps are tapped", () => {
    tap("Wake up");
    tap("Brush teeth");

    expect(progressText()).toBe("2 of 4");
  });

  it("counts a step only once when it is tapped twice", () => {
    tap("Wake up");
    tap("Wake up");

    expect(progressText()).toBe("1 of 4");
  });

  it("shows Done! when every step is completed", () => {
    tap("Wake up");
    tap("Brush teeth");
    tap("Get dressed");
    tap("Breakfast");

    expect(progressText()).toBe("4 of 4");
    expect(screen.textContent).toContain("Done!");
  });
});

describe("My Day screen with saved progress", () => {
  const TODAY = "2026-12-10";

  /** Mounts the screen the way main.ts does: restore, then save on every tap. */
  const openApp = (store: LocalStorageRoutineProgressStore) => {
    screen = document.createElement("div");
    mountMyDay(screen, restoreProgress(morningRoutine(), store, TODAY), (routine, stepId) =>
      completeStep(routine, stepId, store, TODAY),
    );
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it("remembers the ticked steps after a reload", () => {
    openApp(new LocalStorageRoutineProgressStore(localStorage));
    tap("Wake up");
    tap("Brush teeth");

    openApp(new LocalStorageRoutineProgressStore(localStorage));

    expect(progressText()).toBe("2 of 4");
    expect(stepButton("Wake up").getAttribute("aria-pressed")).toBe("true");
    expect(stepButton("Brush teeth").getAttribute("aria-pressed")).toBe("true");
    expect(stepButton("Get dressed").getAttribute("aria-pressed")).toBe("false");
  });
});
