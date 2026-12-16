import { describe, expect, it } from "vitest";
import { DuplicateStepError, Routine } from "../domain";
import { editRoutine, restoreRoutine } from "./routine-edits";
import type { RoutineStore } from "./routine-store";

const morningRoutine = () =>
  Routine.create({
    name: "Morning",
    steps: [
      { id: "wake-up", word: "Wake up", emoji: "⏰" },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
    ],
  });

const sampleRoutine = () =>
  Routine.create({
    name: "Sample",
    steps: [{ id: "sample-step", word: "Sample step", emoji: "⭐" }],
  });

/** Remembers the last saved routine, like a real store would, and counts the saves. */
const inMemoryStore = (initial?: Routine) => {
  let saved = initial;
  let saves = 0;
  const store: RoutineStore = {
    load: () => saved,
    save: (routine) => {
      saved = routine;
      saves++;
    },
  };
  return { store, saved: () => saved, saves: () => saves };
};

const stepIds = (routine: Routine | undefined) => routine?.steps.map((step) => step.id);

describe("restoreRoutine", () => {
  it("returns the saved routine, with its steps in order", () => {
    const edited = morningRoutine().moveStep("get-dressed", 0);
    const { store } = inMemoryStore(edited);

    const routine = restoreRoutine(store, sampleRoutine());

    expect(routine.name).toBe("Morning");
    expect(stepIds(routine)).toEqual(["get-dressed", "wake-up", "brush-teeth"]);
  });

  it("returns the fallback when nothing is saved", () => {
    const { store } = inMemoryStore();

    const routine = restoreRoutine(store, sampleRoutine());

    expect(routine.name).toBe("Sample");
    expect(stepIds(routine)).toEqual(["sample-step"]);
  });
});

describe("editRoutine", () => {
  it.each([
    [
      "add",
      (r: Routine) => r.addStep({ id: "wash-hands", word: "Wash hands", emoji: "🧼" }),
      ["wake-up", "brush-teeth", "get-dressed", "wash-hands"],
    ],
    ["remove", (r: Routine) => r.removeStep("brush-teeth"), ["wake-up", "get-dressed"]],
    [
      "move",
      (r: Routine) => r.moveStep("get-dressed", 0),
      ["get-dressed", "wake-up", "brush-teeth"],
    ],
  ])("applies an accepted edit (%s) and saves it", (_case, change, expected) => {
    const { store, saved } = inMemoryStore();

    const edited = editRoutine(morningRoutine(), change, store);

    expect(stepIds(edited)).toEqual(expected);
    expect(stepIds(saved())).toEqual(expected);
  });

  it("throws the domain error on a rejected edit and saves nothing", () => {
    const { store, saves } = inMemoryStore();

    expect(() =>
      editRoutine(
        morningRoutine(),
        (r) => r.addStep({ id: "brush-teeth", word: "Brush teeth", emoji: "🪥" }),
        store,
      ),
    ).toThrow(DuplicateStepError);
    expect(saves()).toBe(0);
  });

  it("saves the steps without ticks, and returns the routine with its ticks", () => {
    const { store, saved } = inMemoryStore();
    const ticked = morningRoutine().complete("wake-up");

    const edited = editRoutine(
      ticked,
      (r) => r.addStep({ id: "wash-hands", word: "Wash hands", emoji: "🧼" }),
      store,
    );

    expect(edited.progress).toEqual({ completed: 1, total: 4 });
    expect(saved()?.progress).toEqual({ completed: 0, total: 4 });
  });
});
