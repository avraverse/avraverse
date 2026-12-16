import { describe, expect, it } from "vitest";
import { type Hint, HintLadder } from "./hint-ladder";
import { Routine } from "./routine";

/** "Get dressed" has no purpose on purpose: it shows the jump from level 1 to level 3. */
const morningRoutine = () =>
  Routine.create({
    name: "Morning",
    steps: [
      { id: "wake-up", word: "Wake up", emoji: "⏰", purpose: "open your eyes and start the day" },
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose: "keep your smile clean" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      { id: "eat-breakfast", word: "Eat breakfast", emoji: "🥣", purpose: "have energy for school" },
    ],
  });

/** Guesses in order from a fresh ladder; returns the hint after each one. */
const hintsFor = (routine: Routine, guesses: string[]): (Hint | undefined)[] => {
  let ladder = HintLadder.start();
  return guesses.map((stepId) => {
    const result = ladder.afterGuess(routine, stepId);
    ladder = result.ladder;
    return result.hint;
  });
};

describe("HintLadder — help grows with each wrong guess on the same step", () => {
  // Wake up is done, so the answer is Brush teeth (it has a purpose).
  const routine = () => morningRoutine().complete("wake-up");

  it("first wrong guess: reminds the last step done", () => {
    const [hint] = hintsFor(routine(), ["get-dressed"]);

    expect(hint?.level).toBe(1);
    expect(hint?.justDid?.word).toBe("Wake up");
    expect(hint?.purpose).toBeUndefined();
    expect(hint?.comesBefore).toBeUndefined();
  });

  it("second wrong guess: also says what the next step is for", () => {
    const [, hint] = hintsFor(routine(), ["get-dressed", "eat-breakfast"]);

    expect(hint?.level).toBe(2);
    expect(hint?.justDid?.word).toBe("Wake up");
    expect(hint?.purpose).toBe("keep your smile clean");
    expect(hint?.comesBefore).toBeUndefined();
  });

  it("third wrong guess: names the step that comes after the answer", () => {
    const [, , hint] = hintsFor(routine(), ["get-dressed", "eat-breakfast", "get-dressed"]);

    expect(hint?.level).toBe(3);
    expect(hint?.justDid?.word).toBe("Wake up");
    expect(hint?.comesBefore?.word).toBe("Get dressed");
  });

  it("stays at the strongest hint after the third wrong guess", () => {
    const hints = hintsFor(routine(), [
      "get-dressed",
      "eat-breakfast",
      "get-dressed",
      "eat-breakfast",
      "get-dressed",
    ]);

    expect(hints.map((hint) => hint?.level)).toEqual([1, 2, 3, 3, 3]);
    expect(hints[4]?.comesBefore?.word).toBe("Get dressed");
  });
});

describe("HintLadder — a right guess starts over", () => {
  it("gives no hint for a right guess", () => {
    const [hint] = hintsFor(morningRoutine().complete("wake-up"), ["brush-teeth"]);

    expect(hint).toBeUndefined();
  });

  it("goes back to the first hint on the next step's first wrong guess", () => {
    let routine = morningRoutine().complete("wake-up");
    let ladder = HintLadder.start();
    for (const guess of ["get-dressed", "eat-breakfast", "get-dressed"]) {
      ladder = ladder.afterGuess(routine, guess).ladder;
    }

    ladder = ladder.afterGuess(routine, "brush-teeth").ladder;
    routine = routine.complete("brush-teeth");
    const { hint } = ladder.afterGuess(routine, "eat-breakfast");

    expect(hint?.level).toBe(1);
    expect(hint?.justDid?.word).toBe("Brush teeth");
  });
});

describe("HintLadder — edge cases", () => {
  it("jumps from the first hint to the strongest when the answer has no purpose", () => {
    // Answer: Get dressed, which has no purpose.
    const routine = morningRoutine().complete("wake-up").complete("brush-teeth");

    const hints = hintsFor(routine, ["eat-breakfast", "eat-breakfast"]);

    expect(hints.map((hint) => hint?.level)).toEqual([1, 3]);
    expect(hints[1]?.purpose).toBeUndefined();
    expect(hints[1]?.comesBefore?.word).toBe("Eat breakfast");
  });

  it("still grows when no step is done yet, without a reminder", () => {
    const hints = hintsFor(morningRoutine(), ["get-dressed", "get-dressed", "get-dressed"]);

    expect(hints.map((hint) => hint?.level)).toEqual([1, 2, 3]);
    expect(hints.every((hint) => hint?.justDid === undefined)).toBe(true);
    expect(hints[1]?.purpose).toBe("open your eyes and start the day");
    expect(hints[2]?.comesBefore?.word).toBe("Brush teeth");
  });

  it("names no step after the answer when the answer is the last step", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed");

    const [, , hint] = hintsFor(routine, ["wake-up", "wake-up", "wake-up"]);

    expect(hint?.level).toBe(3);
    expect(hint?.justDid?.word).toBe("Get dressed");
    expect(hint?.comesBefore).toBeUndefined();
  });

  it("follows a parent's new order", () => {
    const routine = morningRoutine().moveStep("eat-breakfast", 2).complete("wake-up");

    const [, , hint] = hintsFor(routine, ["get-dressed", "get-dressed", "get-dressed"]);

    expect(hint?.comesBefore?.word).toBe("Eat breakfast");
  });

  it("gives no hint once the routine is done", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed")
      .complete("eat-breakfast");

    expect(hintsFor(routine, ["wake-up"])).toEqual([undefined]);
  });
});

describe("HintLadder — never gives the answer away", () => {
  it("no hint, at any level, names the next step or shows its emoji", () => {
    const states = [
      morningRoutine(),
      morningRoutine().complete("wake-up"),
      morningRoutine().complete("wake-up").complete("brush-teeth"),
      morningRoutine().complete("wake-up").complete("brush-teeth").complete("get-dressed"),
    ];

    for (const routine of states) {
      const answer = routine.nextStep;
      if (!answer) throw new Error("expected a next step");
      const wrong = routine.steps.find((step) => step.id !== answer.id)?.id ?? "";

      for (const hint of hintsFor(routine, Array(5).fill(wrong))) {
        expect(hint).toBeDefined();
        expect(hint?.justDid?.id).not.toBe(answer.id);
        expect(hint?.comesBefore?.id).not.toBe(answer.id);
        const text = JSON.stringify(hint);
        expect(text).not.toContain(answer.word);
        expect(text).not.toContain(answer.emoji);
      }
    }
  });
});

describe("HintLadder — purposes a parent writes", () => {
  it("says what the next step is for when a parent set its purpose", () => {
    // Answer: Get dressed, which had no purpose until the parent wrote one.
    const routine = morningRoutine()
      .setPurpose("get-dressed", "be ready to go outside")
      .complete("wake-up")
      .complete("brush-teeth");

    const hints = hintsFor(routine, ["eat-breakfast", "eat-breakfast"]);

    expect(hints.map((hint) => hint?.level)).toEqual([1, 2]);
    expect(hints[1]?.purpose).toBe("be ready to go outside");
  });

  it("skips to the strongest hint when a parent left the purpose blank", () => {
    const routine = morningRoutine()
      .addStep({ id: "pack-bag", word: "Pack bag", emoji: "🎒", purpose: "   " })
      .moveStep("pack-bag", 0);

    const hints = hintsFor(routine, ["wake-up", "wake-up"]);

    expect(hints.map((hint) => hint?.level)).toEqual([1, 3]);
    expect(hints[1]?.purpose).toBeUndefined();
  });
});
