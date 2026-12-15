// @vitest-environment happy-dom
import { Routine } from "@avraverse/routines";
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

const addStep = (word: string, emoji: string) => {
  field("Word").value = word;
  field("Picture").value = emoji;
  press("Add step");
};

const heading = () => normalize(screen.querySelector("h2")?.textContent);

/** Words of the steps listed in the edit view, in order. */
const editedWords = () =>
  Array.from(screen.querySelectorAll("li")).map((item) => {
    const remove = Array.from(item.querySelectorAll("button")).find((b) =>
      accessibleName(b).startsWith("Remove "),
    );
    return remove ? accessibleName(remove).replace(/^Remove /, "") : "";
  });

/** Labels of the kids' step buttons, in order. */
const kidsSteps = () =>
  Array.from(screen.querySelectorAll("button[aria-pressed]")).map((b) => normalize(b.textContent));

const alertText = () => normalize(screen.querySelector('[role="alert"]')?.textContent);

const progressText = () => normalize(screen.querySelector('[role="status"]')?.textContent);

describe("My Day: editing the routine as a parent", () => {
  beforeEach(() => {
    screen = document.createElement("div");
    mountMyDay(screen, morningRoutine());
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

    expect(button("☀️ Wake up").getAttribute("aria-pressed")).toBe("true");
    expect(progressText()).toBe("1 of 5");
  });
});
