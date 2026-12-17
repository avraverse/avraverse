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

const doneItems = () =>
  Array.from(screen.querySelectorAll<HTMLElement>('ul[aria-label="Done so far"] li'));

/** Words of the steps shown as done so far, in order, without how long they took. */
const doneSteps = () =>
  doneItems().map((li) => {
    const copy = li.cloneNode(true) as HTMLElement;
    for (const took of copy.querySelectorAll(".my-day__took")) took.remove();
    return normalize(copy.textContent);
  });

/** Each done row as read aloud: the step, then how long it took when known. */
const doneRows = () => doneItems().map((li) => normalize(li.textContent));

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

  it("shows no reminder before any guess", () => {
    expect(screen.textContent).not.toContain("You just did");
  });

  it("reminds the last step done after a wrong pick", () => {
    pick("Wake up");
    pick("Breakfast");

    expect(screen.textContent).toContain(notYet);
    expect(screen.textContent).toContain("You just did: Wake up. What comes after that?");
  });

  it("only says Not yet after a wrong first pick, as nothing is done yet", () => {
    pick("Brush teeth");

    expect(screen.textContent).toContain(notYet);
    expect(screen.textContent).not.toContain("You just did");
  });

  it("hides the reminder again after a right pick", () => {
    pick("Wake up");
    pick("Breakfast");
    pick("Brush teeth");

    expect(screen.textContent).not.toContain("You just did");
    expect(screen.textContent).not.toContain(notYet);
  });

  it("keeps every choice, all looking the same, while the reminder shows", () => {
    pick("Wake up");
    pick("Breakfast");

    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed", "🪥 Brush teeth"]);
    const looks = choiceButtons().map((b) =>
      Array.from(b.attributes)
        .map((a) => `${a.name}=${a.value}`)
        .sort()
        .join(" "),
    );
    expect(new Set(looks).size).toBe(1);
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

describe("My Day screen: hints grow with each wrong pick", () => {
  const routineWithPurposes = () =>
    Routine.create({
      name: "Morning",
      steps: [
        { id: "wake-up", word: "Wake up", emoji: "☀️", purpose: "open your eyes and start the day" },
        { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose: "keep your smile clean" },
        { id: "get-dressed", word: "Get dressed", emoji: "👕", purpose: "be ready to go outside" },
        { id: "breakfast", word: "Breakfast", emoji: "🥣", purpose: "have energy for school" },
      ],
    });

  const hintText = () => normalize(screen.querySelector(".my-day__hint")?.textContent);
  const justDid = "You just did: Wake up. What comes after that?";

  beforeEach(() => {
    screen = document.createElement("div");
    mountMyDay(screen, routineWithPurposes(), tick, reverse);
    pick("Wake up"); // the answer is now Brush teeth
  });

  it("first wrong pick: reminds the last step done", () => {
    pick("Breakfast");

    expect(hintText()).toBe(`${notYet} ${justDid}`);
  });

  it("second wrong pick: also says what the next step is for", () => {
    pick("Breakfast");
    pick("Get dressed");

    expect(hintText()).toBe(`${notYet} ${justDid} It helps you keep your smile clean.`);
  });

  it("third wrong pick and after: names the step that comes after it", () => {
    pick("Breakfast");
    pick("Get dressed");
    pick("Breakfast");

    expect(hintText()).toBe(`${notYet} ${justDid} After it comes: Get dressed.`);

    pick("Get dressed");
    expect(hintText()).toBe(`${notYet} ${justDid} After it comes: Get dressed.`);
  });

  it("starts over after a right pick", () => {
    pick("Breakfast");
    pick("Get dressed");
    pick("Breakfast");
    pick("Brush teeth");

    expect(hintText()).toBe("");

    pick("Breakfast");
    expect(hintText()).toBe(`${notYet} You just did: Brush teeth. What comes after that?`);
  });

  it("never names the next step or shows its emoji, at any level", () => {
    for (const wrong of ["Breakfast", "Get dressed", "Breakfast", "Get dressed"]) {
      pick(wrong);
      expect(hintText()).not.toContain("Brush teeth");
      expect(hintText()).not.toContain("🪥");
    }
  });

  it("keeps every choice, all looking the same, at the strongest hint", () => {
    pick("Breakfast");
    pick("Get dressed");
    pick("Breakfast");

    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed", "🪥 Brush teeth"]);
    const looks = choiceButtons().map((b) =>
      Array.from(b.attributes)
        .map((a) => `${a.name}=${a.value}`)
        .sort()
        .join(" "),
    );
    expect(new Set(looks).size).toBe(1);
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

describe("My Day screen: a new day", () => {
  const DAY_ONE = "2026-12-10";
  const DAY_TWO = "2026-12-11";

  /** The date the screen sees; tests move it forward instead of waiting for midnight. */
  let day: string;
  let visibility: DocumentVisibilityState;

  const pageBecomesVisible = () => {
    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
  };

  const press = (name: string) => {
    const button = Array.from(screen.querySelectorAll("button")).find(
      (b) => normalize(b.getAttribute("aria-label") ?? b.textContent) === name,
    );
    if (!button) throw new Error(`No button named "${name}"`);
    button.click();
  };

  /** Words of the steps listed in the edit view, in order. */
  const editedWords = () =>
    Array.from(screen.querySelectorAll<HTMLButtonElement>("li button[aria-label^='Remove ']")).map(
      (b) => (b.getAttribute("aria-label") ?? "").replace(/^Remove /, ""),
    );

  const heading = () => normalize(screen.querySelector("h2")?.textContent);

  const openApp = (
    complete: (routine: Routine, stepId: string, date: string) => Routine = tick,
  ) => {
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), complete, reverse, () => day);
  };

  beforeEach(() => {
    day = DAY_ONE;
    visibility = "hidden";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("clears the ticks when the page becomes visible on a new day", () => {
    openApp();
    pick("Wake up");
    pick("Brush teeth");

    day = DAY_TWO;
    pageBecomesVisible();

    expect(progressText()).toBe("0 of 4");
    expect(doneSteps()).toEqual([]);
    expect(choices()).toEqual(["🥣 Breakfast", "👕 Get dressed", "🪥 Brush teeth", "☀️ Wake up"]);
  });

  it("keeps the ticks when the page becomes visible on the same day", () => {
    openApp();
    pick("Wake up");

    pageBecomesVisible();

    expect(progressText()).toBe("1 of 4");
    expect(doneSteps()).toEqual(["☀️ Wake up"]);
  });

  it("ticks and saves nothing on the first tap of a new day, then saves the next tap under the new date", () => {
    const store = new LocalStorageRoutineProgressStore(localStorage);
    openApp((routine, stepId, date) => completeStep(routine, stepId, store, date));
    pick("Wake up");

    day = DAY_TWO;
    pick("Brush teeth");

    expect(progressText()).toBe("0 of 4");
    expect(doneSteps()).toEqual([]);
    expect(screen.textContent).not.toContain(notYet);
    expect(store.load(DAY_TWO)).toEqual([]);

    pick("Wake up");

    expect(doneSteps()).toEqual(["☀️ Wake up"]);
    expect(store.load(DAY_TWO)).toEqual(["wake-up"]);
  });

  it("keeps a parent's edits on a new day and clears only the ticks", () => {
    openApp();
    pick("Wake up");
    press("For parents");
    press("Remove Get dressed");
    press("Move Breakfast up");
    press("Back to My Day");

    day = DAY_TWO;
    pageBecomesVisible();

    expect(progressText()).toBe("0 of 3");
    expect(doneSteps()).toEqual([]);
    expect(choices()).toEqual(["🪥 Brush teeth", "🥣 Breakfast", "☀️ Wake up"]);

    pick("Wake up");
    pick("Breakfast");
    expect(doneSteps()).toEqual(["☀️ Wake up", "🥣 Breakfast"]);
  });

  it("does not throw a parent out of the editor, and clears the ticks when they go back", () => {
    openApp();
    pick("Wake up");
    press("For parents");
    press("Remove Get dressed");

    day = DAY_TWO;
    pageBecomesVisible();

    expect(heading()).toBe("Edit routine");
    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Breakfast"]);

    press("Back to My Day");

    expect(progressText()).toBe("0 of 3");
    expect(doneSteps()).toEqual([]);
    expect(choices()).toEqual(["🥣 Breakfast", "🪥 Brush teeth", "☀️ Wake up"]);
  });
});

describe("My Day screen: how long each step took", () => {
  /** The time the screen sees, in ms; tests move it instead of waiting. */
  let now: number;
  const wait = (seconds: number) => {
    now += seconds * 1000;
  };

  const press = (name: string) => {
    const button = Array.from(screen.querySelectorAll("button")).find(
      (b) => normalize(b.textContent) === name,
    );
    if (!button) throw new Error(`No button named "${name}"`);
    button.click();
  };

  const timeTexts = () =>
    Array.from(screen.querySelectorAll(".my-day__took")).map((el) => normalize(el.textContent));

  beforeEach(() => {
    now = 1_000_000;
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), tick, reverse, undefined, undefined, () => now);
  });

  it("shows no time for the first step after the page loads", () => {
    wait(20);
    pick("Wake up");

    expect(doneRows()).toEqual(["☀️ Wake up"]);
  });

  it("shows how long the next step took, from its question to the right pick", () => {
    pick("Wake up");
    wait(20);
    pick("Brush teeth");

    expect(doneRows()).toEqual(["☀️ Wake up", "🪥 Brush teeth 20 seconds"]);
  });

  it("does not restart the time on a wrong pick", () => {
    pick("Wake up");
    wait(10);
    pick("Breakfast");
    wait(15);
    pick("Brush teeth");

    expect(timeTexts()).toEqual(["25 seconds"]);
  });

  it("says minutes from one minute on, and 1 second in the singular", () => {
    pick("Wake up");
    wait(3 * 60 + 40);
    pick("Brush teeth");
    wait(1);
    pick("Get dressed");

    expect(timeTexts()).toEqual(["3 minutes", "1 second"]);
  });

  it("shows no time while the child is thinking, even as time passes", () => {
    pick("Wake up");
    wait(45);

    expect(timeTexts()).toEqual([]);
    expect(screen.textContent).not.toMatch(/second|minute/);
  });

  it("shows no time for the step on screen after a parent goes back from the editor", () => {
    pick("Wake up");
    wait(5);
    press("For parents");
    wait(60);
    press("Back to My Day");
    wait(10);
    pick("Brush teeth");

    expect(timeTexts()).toEqual([]);

    wait(8);
    pick("Get dressed");
    expect(timeTexts()).toEqual(["8 seconds"]);
  });

  it("never turns time into a race: no fast, slow, record or total, even when done", () => {
    for (const word of ["Wake up", "Brush teeth", "Get dressed", "Breakfast"]) {
      wait(30);
      pick(word);
    }

    expect(screen.textContent).toContain("Done!");
    expect(timeTexts()).toEqual(["30 seconds", "30 seconds", "30 seconds"]);
    expect(screen.textContent?.toLowerCase()).not.toMatch(/\b(fast|slow|record|total|best)\b/);
  });
});
