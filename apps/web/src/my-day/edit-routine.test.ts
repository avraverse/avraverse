// @vitest-environment happy-dom
import {
  completeStep,
  editRoutine,
  LocalStorageRoutineProgressStore,
  LocalStorageRoutineStore,
  Routine,
  restoreProgress,
  restoreRoutine,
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

const normalize = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** The accessible name of a button: its aria-label, or else its visible text. */
const accessibleName = (button: HTMLButtonElement) =>
  normalize(button.getAttribute("aria-label") ?? button.textContent);

const buttons = () => Array.from(screen.querySelectorAll("button"));

const findButton = (name: string) => buttons().find((b) => accessibleName(b) === name);

const button = (name: string): HTMLButtonElement => {
  const found = findButton(name);
  if (!found) throw new Error(`No button named "${name}"`);
  return found;
};

const press = (name: string) => button(name).click();

/** The input labelled `text`, either nested in its <label> or linked with `for`. */
const field = (text: string): HTMLInputElement => {
  const label = Array.from(screen.querySelectorAll("label")).find((l) =>
    normalize(l.textContent).startsWith(text),
  );
  const input =
    label?.querySelector("input") ??
    (label?.htmlFor ? screen.querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null);
  if (!input) throw new Error(`No field labelled "${text}"`);
  return input;
};

const addStep = (word: string, emoji: string, purpose?: string) => {
  field("Word").value = word;
  field("Picture").value = emoji;
  if (purpose !== undefined) field("What is it for?").value = purpose;
  press("Add step");
};

/** Types a new purpose into a listed step's field and leaves it, as a parent would. */
const changePurposeOf = (word: string, purpose: string) => {
  const input = field(`What ${word} is for`);
  input.value = purpose;
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

const hintText = () => normalize(screen.querySelector(".my-day__hint")?.textContent);

const heading = () => normalize(screen.querySelector("h2")?.textContent);

/** Words of the steps listed in the edit view, in order. */
const editedWords = () =>
  Array.from(screen.querySelectorAll("li")).map((item) => {
    const remove = Array.from(item.querySelectorAll("button")).find((b) =>
      accessibleName(b).startsWith("Remove "),
    );
    return remove ? accessibleName(remove).replace(/^Remove /, "") : "";
  });

/** Labels of the kids' answer choices, in order (the shuffle keeps routine order here). */
const kidsSteps = () =>
  Array.from(screen.querySelectorAll('[role="group"] button')).map((b) => normalize(b.textContent));

/** Labels of the steps the kids' view shows as done so far. */
const doneSteps = () =>
  Array.from(screen.querySelectorAll('ul[aria-label="Done so far"] li')).map((li) =>
    normalize(li.textContent),
  );

/** Keeps the routine order, so the kids' choices never depend on luck. */
const keepOrder = <T>(items: readonly T[]): T[] => [...items];

const alertText = () => normalize(screen.querySelector('[role="alert"]')?.textContent);

const progressText = () => normalize(screen.querySelector('[role="status"]')?.textContent);

describe("My Day: editing the routine as a parent", () => {
  beforeEach(() => {
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), (routine, stepId) => routine.complete(stepId), keepOrder);
  });

  it("shows a For parents link and no edit controls in the kids' view", () => {
    expect(findButton("For parents")).toBeDefined();
    const names = buttons().map(accessibleName);
    expect(names.some((n) => /^(Remove|Move) /.test(n))).toBe(false);
    expect(names).not.toContain("Add step");
  });

  it("opens Edit routine with the steps in order", () => {
    press("For parents");

    expect(heading()).toBe("Edit routine");
    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Get dressed", "Breakfast"]);
  });

  it("adds a step at the end", () => {
    press("For parents");
    addStep("Wash hands", "🧼");

    expect(editedWords()).toEqual([
      "Wake up",
      "Brush teeth",
      "Get dressed",
      "Breakfast",
      "Wash hands",
    ]);
  });

  it("removes a step", () => {
    press("For parents");
    press("Remove Get dressed");

    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Breakfast"]);
  });

  it("moves a step up and another down", () => {
    press("For parents");
    press("Move Breakfast up");
    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Breakfast", "Get dressed"]);

    press("Move Wake up down");
    expect(editedWords()).toEqual(["Brush teeth", "Wake up", "Breakfast", "Get dressed"]);
  });

  it("cannot move the first step up or the last step down", () => {
    press("For parents");

    expect(button("Move Wake up up").disabled).toBe(true);
    expect(button("Move Breakfast down").disabled).toBe(true);
    expect(button("Move Wake up down").disabled).toBe(false);
    expect(button("Move Breakfast up").disabled).toBe(false);
  });

  it("shows a clear message when the same step is added twice, and keeps the list", () => {
    press("For parents");
    addStep("Brush teeth", "🪥");

    expect(alertText()).toBe('"Brush teeth" is already in the routine.');
    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Get dressed", "Breakfast"]);
  });

  it("clears the message after the next edit works", () => {
    press("For parents");
    addStep("Brush teeth", "🪥");
    addStep("Wash hands", "🧼");

    expect(alertText()).toBe("");
  });

  it("gives every button a name, unique for each step", () => {
    press("For parents");
    const names = buttons().map(accessibleName);

    expect(names.every((n) => n.length > 0)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(
      expect.arrayContaining([
        "Move Brush teeth up",
        "Move Brush teeth down",
        "Remove Brush teeth",
        "Add step",
        "Back to My Day",
      ]),
    );
  });

  it("shows the edited routine to the kids after going back", () => {
    press("For parents");
    addStep("Wash hands", "🧼");
    press("Remove Get dressed");
    press("Move Breakfast up");
    press("Back to My Day");

    expect(findButton("Add step")).toBeUndefined();
    expect(kidsSteps()).toEqual(["☀️ Wake up", "🥣 Breakfast", "🪥 Brush teeth", "🧼 Wash hands"]);
    expect(progressText()).toBe("0 of 4");
  });

  it("keeps a ticked step ticked after editing", () => {
    button("☀️ Wake up").click();
    press("For parents");
    addStep("Wash hands", "🧼");
    press("Back to My Day");

    expect(doneSteps()).toEqual(["☀️ Wake up"]);
    expect(progressText()).toBe("1 of 5");
  });

  it("asks the kids for the step a parent moved to the top", () => {
    press("For parents");
    press("Move Breakfast up");
    press("Move Breakfast up");
    press("Move Breakfast up");
    press("Back to My Day");

    button("🥣 Breakfast").click();

    expect(doneSteps()).toEqual(["🥣 Breakfast"]);
    expect(progressText()).toBe("1 of 4");
  });
});

describe("My Day: a parent writes what a step is for", () => {
  const namesStep = '"What is it for?" can\'t use the words of "Wash hands": it would give the answer away.';
  const withPurpose = () =>
    Routine.create({
      name: "Morning",
      steps: [
        { id: "wake-up", word: "Wake up", emoji: "☀️" },
        { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose: "keep your smile clean" },
        { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      ],
    });

  beforeEach(() => {
    screen = document.createElement("div");
    mountMyDay(screen, withPurpose(), (routine, stepId) => routine.complete(stepId), keepOrder);
    press("For parents");
  });

  /** Back to the kids' view, where Wake up comes next, then picks wrong twice. */
  const secondWrongPickOnWakeUp = () => {
    press("Back to My Day");
    button("👕 Get dressed").click();
    button("👕 Get dressed").click();
  };

  it("adds a step with a purpose, which the kids' hint then uses", () => {
    addStep("Wash hands", "🧼", "get rid of germs before you eat");
    press("Move Wash hands up");

    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Wash hands", "Get dressed"]);
    expect(field("What Wash hands is for").value).toBe("get rid of germs before you eat");
    expect(field("What is it for?").value).toBe("");

    press("Back to My Day");
    button("☀️ Wake up").click();
    button("🪥 Brush teeth").click();
    button("👕 Get dressed").click();
    button("👕 Get dressed").click();

    expect(hintText()).toContain("It helps you get rid of germs before you eat.");
  });

  it("does not ask for a purpose: the field is optional", () => {
    expect(field("What is it for?").required).toBe(false);
  });

  it("rejects an added purpose that names the step, with a clear message, and keeps what was typed", () => {
    addStep("Wash hands", "🧼", "wash away the germs");

    expect(alertText()).toBe(namesStep);
    expect(editedWords()).toEqual(["Wake up", "Brush teeth", "Get dressed"]);
    expect(field("Word").value).toBe("Wash hands");
    expect(field("What is it for?").value).toBe("wash away the germs");
  });

  it("shows each step's purpose in its own field", () => {
    expect(field("What Wake up is for").value).toBe("");
    expect(field("What Brush teeth is for").value).toBe("keep your smile clean");
    expect(field("What Get dressed is for").value).toBe("");
    expect(field("What Get dressed is for").required).toBe(false);
  });

  it("changes the purpose of a step, and the kids' hint uses it", () => {
    changePurposeOf("Wake up", "open your eyes and start the day");

    expect(alertText()).toBe("");
    expect(field("What Wake up is for").value).toBe("open your eyes and start the day");

    secondWrongPickOnWakeUp();
    expect(hintText()).toContain("It helps you open your eyes and start the day.");
  });

  it("removes the purpose when the field is emptied, and the hint skips it", () => {
    changePurposeOf("Brush teeth", "");
    press("Back to My Day");
    button("☀️ Wake up").click();
    button("👕 Get dressed").click();
    button("👕 Get dressed").click();

    expect(hintText()).not.toContain("It helps you");
    expect(hintText()).toContain("After it comes: Get dressed.");
  });

  it("rejects a changed purpose that names the step and keeps the old one", () => {
    changePurposeOf("Brush teeth", "clean your teeth");

    expect(alertText()).toBe(
      '"What is it for?" can\'t use the words of "Brush teeth": it would give the answer away.',
    );

    press("Back to My Day");
    button("☀️ Wake up").click();
    button("👕 Get dressed").click();
    button("👕 Get dressed").click();
    expect(hintText()).toContain("It helps you keep your smile clean.");
  });
});

describe("My Day: saving a parent's edits", () => {
  const TODAY = "2026-12-16";
  const ROUTINE_KEY = "avraverse.routines.my-day.routine";

  /** Mounts the screen the way main.ts does; calling it again acts as a reload. */
  const openApp = () => {
    screen = document.createElement("div");
    const routineStore = new LocalStorageRoutineStore(localStorage);
    const progressStore = new LocalStorageRoutineProgressStore(localStorage);
    mountMyDay(
      screen,
      restoreProgress(restoreRoutine(routineStore, morningRoutine()), progressStore, TODAY),
      (routine, stepId) => completeStep(routine, stepId, progressStore, TODAY),
      keepOrder,
      () => TODAY,
      (routine, change) => editRoutine(routine, change, routineStore),
    );
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it("keeps the added, removed and moved steps after a reload, without pressing Back", () => {
    openApp();
    press("For parents");
    addStep("Wash hands", "🧼");
    press("Remove Get dressed");
    press("Move Breakfast up");

    openApp();

    expect(kidsSteps()).toEqual(["☀️ Wake up", "🥣 Breakfast", "🪥 Brush teeth", "🧼 Wash hands"]);
    press("For parents");
    expect(editedWords()).toEqual(["Wake up", "Breakfast", "Brush teeth", "Wash hands"]);
  });

  it("saves nothing when an edit is rejected", () => {
    openApp();
    press("For parents");
    press("Remove Get dressed");
    const before = localStorage.getItem(ROUTINE_KEY);

    addStep("Brush teeth", "🪥");

    expect(alertText()).toBe('"Brush teeth" is already in the routine.');
    expect(localStorage.getItem(ROUTINE_KEY)).toBe(before);
  });

  it("keeps both today's ticks and the edited steps after a reload", () => {
    openApp();
    button("☀️ Wake up").click();
    press("For parents");
    addStep("Wash hands", "🧼");
    press("Back to My Day");

    openApp();

    expect(doneSteps()).toEqual(["☀️ Wake up"]);
    expect(progressText()).toBe("1 of 5");
    expect(kidsSteps()).toEqual(["🪥 Brush teeth", "👕 Get dressed", "🥣 Breakfast", "🧼 Wash hands"]);
  });

  it("keeps added and changed purposes after a reload", () => {
    openApp();
    press("For parents");
    addStep("Wash hands", "🧼", "get rid of germs before you eat");
    changePurposeOf("Brush teeth", "keep your smile clean");

    openApp();
    press("For parents");

    expect(field("What Wash hands is for").value).toBe("get rid of germs before you eat");
    expect(field("What Brush teeth is for").value).toBe("keep your smile clean");
  });

  it("saves nothing when a purpose is rejected", () => {
    openApp();
    press("For parents");
    changePurposeOf("Brush teeth", "keep your smile clean");
    const before = localStorage.getItem(ROUTINE_KEY);

    changePurposeOf("Brush teeth", "clean your teeth");
    addStep("Wash hands", "🧼", "wash away the germs");

    expect(localStorage.getItem(ROUTINE_KEY)).toBe(before);
  });
});
