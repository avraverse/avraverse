import { describe, expect, it } from "vitest";
import { Routine } from "./routine";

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

describe("Routine", () => {
  it("keeps its steps in the order they were given, each with a word and a picture", () => {
    const routine = morningRoutine();

    expect(routine.steps.map((step) => [step.word, step.emoji])).toEqual([
      ["Wake up", "⏰"],
      ["Brush teeth", "🪥"],
      ["Get dressed", "👕"],
      ["Eat breakfast", "🥣"],
    ]);
  });

  it("starts with no step completed", () => {
    const routine = morningRoutine();

    expect(routine.steps.every((step) => !step.isCompleted)).toBe(true);
    expect(routine.progress).toEqual({ completed: 0, total: 4 });
    expect(routine.isDone).toBe(false);
  });

  it("lets a kid complete a step", () => {
    const routine = morningRoutine().complete("brush-teeth");

    const brushTeeth = routine.steps.find((step) => step.id === "brush-teeth");
    expect(brushTeeth?.isCompleted).toBe(true);
  });

  it("shows progress as 2 of 4 after completing two steps", () => {
    const routine = morningRoutine().complete("wake-up").complete("brush-teeth");

    expect(routine.progress).toEqual({ completed: 2, total: 4 });
  });

  it("is not done while any step is still pending", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed");

    expect(routine.isDone).toBe(false);
  });

  it("is done when every step is complete", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed")
      .complete("eat-breakfast");

    expect(routine.progress).toEqual({ completed: 4, total: 4 });
    expect(routine.isDone).toBe(true);
  });

  it("changes nothing when the same step is completed twice", () => {
    const once = morningRoutine().complete("wake-up");
    const twice = once.complete("wake-up");

    expect(twice.progress).toEqual({ completed: 1, total: 4 });
    expect(twice.steps).toEqual(once.steps);
    expect(twice.isDone).toBe(false);
  });
});
