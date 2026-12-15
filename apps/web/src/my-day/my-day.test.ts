// @vitest-environment happy-dom
import {
  completeStep,
  LocalStorageRoutineProgressStore,
  Routine,
  restoreProgress,
} from "@avraverse/routines";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountMyDay } from "./index";
import type { Shuffle } from "./shuffle";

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

/** Mixed order that never depends on luck: the remaining steps, last first. */
const reverse = <T>(items: readonly T[]): T[] => [...items].reverse();

const tick = (routine: Routine, stepId: string) => routine.complete(stepId);

let screen: HTMLElement;

const normalize = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** The "What comes next?" question. */
const question = () =>
  Array.from(screen.querySelectorAll("h3")).find(
    (h) => normalize(h.textContent) === "What comes next?",
  );

/** The answer buttons, grouped under the question. */
const choiceButtons = () =>
  Array.from(screen.querySelectorAll<HTMLButtonElement>('[role="group"] button'));

const choices = () => choiceButtons().map((b) => normalize(b.textContent));

const pick = (word: string) => {
  const button = choiceButtons().find((b) => normalize(b.textContent).endsWith(word));
  if (!button) throw new Error(`No choice for "${word}"`);
  button.click();
};

/** Words of the steps shown as done so far, in order. */
const doneSteps = () =>
  Array.from(screen.querySelectorAll('ul[aria-label="Done so far"] li')).map((li) =>
    normalize(li.textContent),
  );

const progressText = () => normalize(screen.querySelector('[role="status"]')?.textContent);

const notYet = "Not yet, think again";

describe("My Day screen", () => {
  beforeEach(() => {
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), tick, reverse);
  });

  it("asks What comes next? with every step as a choice, in the mixed order", () => {
    expect(question()).toBeDefined();
    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed", "🪥 Brush teeth", "☀️ Wake up"]);
    expect(doneSteps()).toEqual([]);
  });

  it("starts with 0 of 4 and is not done", () => {
    expect(progressText()).toBe("0 of 4");
    expect(screen.textContent).not.toContain("Done!");
  });

  it("ticks the right pick and asks again for the steps left", () => {
    pick("Wake up");

    expect(doneSteps()).toEqual(["☀️ Wake up"]);
    expect(progressText()).toBe("1 of 4");
    expect(question()).toBeDefined();
    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed", "🪥 Brush teeth"]);
  });

  it("shows 2 of 4 after two right picks", () => {
    pick("Wake up");
    pick("Brush teeth");

    expect(progressText()).toBe("2 of 4");
  });

  it("ticks nothing on a wrong pick, says Not yet and keeps the same choices", () => {
    pick("Brush teeth");

    expect(doneSteps()).toEqual([]);
    expect(progressText()).toBe("0 of 4");
    expect(screen.textContent).toContain(notYet);
    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed", "🪥 Brush teeth", "☀️ Wake up"]);
  });

  it("does not reveal the answer after a wrong pick", () => {
    pick("Brush teeth");

    const looks = choiceButtons().map((b) =>
      Array.from(b.attributes)
        .map((a) => `${a.name}=${a.value}`)
        .sort()
        .join(" "),
    );
    expect(new Set(looks).size).toBe(1);
  });

  it("lets the child try again after a wrong pick, and clears the hint", () => {
    pick("Brush teeth");
    pick("Wake up");

    expect(doneSteps()).toEqual(["☀️ Wake up"]);
    expect(screen.textContent).not.toContain(notYet);
  });

  it("no longer offers a step that is done", () => {
    pick("Wake up");

    expect(choices().some((c) => c.endsWith("Wake up"))).toBe(false);
  });

  it("shows Done! and no question when every step is done", () => {
    pick("Wake up");
    pick("Brush teeth");
    pick("Get dressed");
    pick("Breakfast");

    expect(progressText()).toBe("4 of 4");
    expect(screen.textContent).toContain("Done!");
    expect(question()).toBeUndefined();
    expect(choiceButtons()).toEqual([]);
  });
});

describe("My Day screen: mixed order", () => {
  it("mixes exactly the steps left, for every new question", () => {
    const shuffle = vi.fn<Shuffle>(reverse);
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), tick, shuffle);

    pick("Wake up");

    const asked = shuffle.mock.calls.map(([steps]) =>
      (steps as readonly { word: string }[]).map((step) => step.word),
    );
    expect(asked).toEqual([
      ["Wake up", "Brush teeth", "Get dressed", "Breakfast"],
      ["Brush teeth", "Get dressed", "Breakfast"],
    ]);
  });

  it("does not mix again after a wrong pick", () => {
    const shuffle = vi.fn<Shuffle>(reverse);
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), tick, shuffle);

    pick("Breakfast");

    expect(shuffle).toHaveBeenCalledTimes(1);
  });
});

describe("My Day screen: keyboard and screen readers", () => {
  afterEach(() => {
    screen.remove();
  });

  it("moves the focus to the question after a right pick", () => {
    screen = document.createElement("div");
    document.body.append(screen);
    mountMyDay(screen, morningRoutine(), tick, reverse);

    pick("Wake up");

    expect(document.activeElement).toBe(question());
  });
});

describe("My Day screen with saved progress", () => {
  const TODAY = "2026-12-10";

  /** Mounts the screen the way main.ts does: restore, then save on every right pick. */
  const openApp = (store: LocalStorageRoutineProgressStore) => {
    screen = document.createElement("div");
    mountMyDay(
      screen,
      restoreProgress(morningRoutine(), store, TODAY),
      (routine, stepId) => completeStep(routine, stepId, store, TODAY),
      reverse,
    );
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it("remembers the done steps after a reload and asks for the next one", () => {
    openApp(new LocalStorageRoutineProgressStore(localStorage));
    pick("Wake up");
    pick("Brush teeth");

    openApp(new LocalStorageRoutineProgressStore(localStorage));

    expect(progressText()).toBe("2 of 4");
    expect(doneSteps()).toEqual(["☀️ Wake up", "🪥 Brush teeth"]);
    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed"]);

    pick("Get dressed");
    expect(doneSteps()).toEqual(["☀️ Wake up", "🪥 Brush teeth", "👕 Get dressed"]);
  });
});
