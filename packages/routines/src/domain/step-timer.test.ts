import { describe, expect, it } from "vitest";
import { Routine } from "./routine";
import { StepTimer, timeTaken } from "./step-timer";

const morningRoutine = () =>
  Routine.create({
    name: "Morning",
    steps: [
      { id: "wake-up", word: "Wake up", emoji: "⏰" },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
    ],
  });

const seconds = (s: number) => s * 1000;

describe("StepTimer — how long a step took", () => {
  it("gives the time from the question to the right pick", () => {
    const { took } = StepTimer.startedAt(seconds(100)).afterGuess(
      morningRoutine(),
      "wake-up",
      seconds(120),
    );

    expect(took).toEqual({ amount: 20, unit: "second" });
  });

  it("does not restart on a wrong pick, and gives no time for it", () => {
    const routine = morningRoutine();
    const wrong = StepTimer.startedAt(0).afterGuess(routine, "get-dressed", seconds(10));

    expect(wrong.took).toBeUndefined();

    const right = wrong.timer.afterGuess(routine, "wake-up", seconds(25));
    expect(right.took).toEqual({ amount: 25, unit: "second" });
  });

  it("times the next step from the previous right pick", () => {
    let routine = morningRoutine();
    const first = StepTimer.startedAt(0).afterGuess(routine, "wake-up", seconds(30));
    routine = routine.complete("wake-up");

    const { took } = first.timer.afterGuess(routine, "brush-teeth", seconds(42));

    expect(took).toEqual({ amount: 12, unit: "second" });
  });

  it("gives no time when the start is unknown, then times the next step", () => {
    let routine = morningRoutine();
    const first = StepTimer.unknownStart().afterGuess(routine, "wake-up", seconds(30));
    routine = routine.complete("wake-up");

    expect(first.took).toBeUndefined();

    const { took } = first.timer.afterGuess(routine, "brush-teeth", seconds(50));
    expect(took).toEqual({ amount: 20, unit: "second" });
  });

  it("never invents a time when the clock went back", () => {
    const { took } = StepTimer.startedAt(seconds(100)).afterGuess(
      morningRoutine(),
      "wake-up",
      seconds(90),
    );

    expect(took).toBeUndefined();
  });

  it("gives no time once the routine is done", () => {
    const done = morningRoutine().complete("wake-up").complete("brush-teeth").complete("get-dressed");

    const { took } = StepTimer.startedAt(0).afterGuess(done, "wake-up", seconds(20));

    expect(took).toBeUndefined();
  });
});

describe("timeTaken — words a kid can read, rounded down", () => {
  it.each([
    [400, { amount: 1, unit: "second" }],
    [seconds(1), { amount: 1, unit: "second" }],
    [59_900, { amount: 59, unit: "second" }],
    [seconds(60), { amount: 1, unit: "minute" }],
    [seconds(119), { amount: 1, unit: "minute" }],
    [seconds(180), { amount: 3, unit: "minute" }],
    [seconds(75 * 60), { amount: 75, unit: "minute" }],
  ])("%i ms → %o", (ms, expected) => {
    expect(timeTaken(ms)).toEqual(expected);
  });
});
