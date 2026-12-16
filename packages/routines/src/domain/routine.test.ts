import { describe, expect, it } from "vitest";
import { Routine } from "./routine";
import {
  DuplicateStepError,
  PositionOutOfRangeError,
  PurposeNamesStepError,
  UnknownStepError,
} from "./routine-errors";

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

const kidA = () =>
  Routine.create({
    name: "Kid A — Morning",
    steps: [
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      { id: "breakfast", word: "Breakfast", emoji: "🥣" },
    ],
  });

const kidB = () =>
  Routine.create({
    name: "Kid B — Morning",
    steps: [
      { id: "brush-teeth", word: "Brush teeth", emoji: "🪥" },
      { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      { id: "breakfast", word: "Breakfast", emoji: "🥣" },
      { id: "pack-bag", word: "Pack bag", emoji: "🎒" },
    ],
  });

const packBag = { id: "pack-bag", word: "Pack bag", emoji: "🎒" };

const words = (routine: Routine) => routine.steps.map((step) => step.word);

describe("Routine — editing by a parent", () => {
  describe("adding a step", () => {
    it("adds the new step at the end", () => {
      const routine = kidA().addStep(packBag);

      expect(words(routine)).toEqual([
        "Brush teeth",
        "Get dressed",
        "Breakfast",
        "Pack bag",
      ]);
    });

    it("adds the new step not completed, keeping the other ticks", () => {
      const routine = kidA().complete("brush-teeth").addStep(packBag);

      expect(routine.steps.at(-1)?.isCompleted).toBe(false);
      expect(routine.steps[0]?.isCompleted).toBe(true);
      expect(routine.progress).toEqual({ completed: 1, total: 4 });
    });

    it("rejects a step whose id is already in the routine", () => {
      expect(() =>
        kidA().addStep({ id: "breakfast", word: "Breakfast", emoji: "🥣" }),
      ).toThrow(DuplicateStepError);
    });
  });

  describe("removing a step", () => {
    it("removes the step and keeps the others in order", () => {
      const routine = kidB().removeStep("get-dressed");

      expect(words(routine)).toEqual(["Brush teeth", "Breakfast", "Pack bag"]);
    });

    it("updates the progress to 2 of 3", () => {
      const routine = kidB()
        .complete("brush-teeth")
        .complete("breakfast")
        .removeStep("pack-bag");

      expect(routine.progress).toEqual({ completed: 2, total: 3 });
    });

    it("rejects an unknown step", () => {
      expect(() => kidB().removeStep("feed-the-dragon")).toThrow(
        UnknownStepError,
      );
    });
  });

  describe("moving a step", () => {
    it("moves a step up to a new position", () => {
      const routine = kidB().moveStep("pack-bag", 0);

      expect(words(routine)).toEqual([
        "Pack bag",
        "Brush teeth",
        "Get dressed",
        "Breakfast",
      ]);
    });

    it("moves a step down to a new position", () => {
      const routine = kidB().moveStep("brush-teeth", 2);

      expect(words(routine)).toEqual([
        "Get dressed",
        "Breakfast",
        "Brush teeth",
        "Pack bag",
      ]);
    });

    it("keeps the tick of the moved step", () => {
      const routine = kidB().complete("breakfast").moveStep("breakfast", 0);

      expect(routine.steps[0]).toMatchObject({
        word: "Breakfast",
        isCompleted: true,
      });
      expect(routine.progress).toEqual({ completed: 1, total: 4 });
    });

    it("rejects an unknown step", () => {
      expect(() => kidB().moveStep("feed-the-dragon", 0)).toThrow(
        UnknownStepError,
      );
    });

    it.each([-1, 4, 1.5])("rejects position %s as out of range", (position) => {
      expect(() => kidB().moveStep("pack-bag", position)).toThrow(
        PositionOutOfRangeError,
      );
    });
  });

  it("leaves the original routine unchanged", () => {
    const original = kidA();

    original.addStep(packBag);
    original.removeStep("get-dressed");
    original.moveStep("breakfast", 0);

    expect(words(original)).toEqual(["Brush teeth", "Get dressed", "Breakfast"]);
  });
});

describe("Routine — which step comes next", () => {
  it("expects the first step at the start", () => {
    expect(morningRoutine().nextStep?.word).toBe("Wake up");
  });

  it("expects the second step once the first is done", () => {
    expect(morningRoutine().complete("wake-up").nextStep?.word).toBe("Brush teeth");
  });

  it("expects nothing when every step is done", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed")
      .complete("eat-breakfast");

    expect(routine.nextStep).toBeUndefined();
  });

  it("follows the new order after a parent moves a step", () => {
    expect(kidB().moveStep("breakfast", 0).nextStep?.word).toBe("Breakfast");
  });

  it("skips a done step that a parent moved further down", () => {
    const routine = kidB().complete("brush-teeth").moveStep("brush-teeth", 2);

    expect(words(routine)).toEqual(["Get dressed", "Breakfast", "Brush teeth", "Pack bag"]);
    expect(routine.nextStep?.word).toBe("Get dressed");
  });

  it("says a step is next only when it is the next one", () => {
    const routine = morningRoutine().complete("wake-up");

    expect(routine.isNext("brush-teeth")).toBe(true);
    expect(routine.isNext("wake-up")).toBe(false);
    expect(routine.isNext("get-dressed")).toBe(false);
    expect(routine.isNext("feed-the-dragon")).toBe(false);
  });
});

describe("Routine — a reminder after a guess", () => {
  it("gives no reminder for a right guess", () => {
    const routine = morningRoutine().complete("wake-up");

    expect(routine.reminderAfterGuess("brush-teeth")).toBeUndefined();
  });

  it("gives no reminder for a wrong guess when no step is done yet", () => {
    expect(morningRoutine().reminderAfterGuess("get-dressed")).toBeUndefined();
  });

  it("reminds the last step done after a wrong guess", () => {
    const routine = morningRoutine().complete("wake-up").complete("brush-teeth");

    expect(routine.reminderAfterGuess("eat-breakfast")?.word).toBe("Brush teeth");
  });

  it("never reminds the step that comes next", () => {
    const routine = morningRoutine().complete("wake-up");

    for (const guess of ["wake-up", "get-dressed", "eat-breakfast", "feed-the-dragon"]) {
      expect(routine.reminderAfterGuess(guess)?.id).not.toBe(routine.nextStep?.id);
    }
  });

  it("follows a parent's new order", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .moveStep("wake-up", 1);

    expect(words(routine)).toEqual(["Brush teeth", "Wake up", "Get dressed", "Eat breakfast"]);
    expect(routine.reminderAfterGuess("eat-breakfast")?.word).toBe("Wake up");
  });

  it("gives no reminder when the routine is done", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed")
      .complete("eat-breakfast");

    expect(routine.reminderAfterGuess("wake-up")).toBeUndefined();
  });
});

describe("Routine — what a step is for", () => {
  it("keeps an optional purpose for a step", () => {
    const routine = Routine.create({
      name: "Morning",
      steps: [
        { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose: "keep your smile clean" },
        { id: "get-dressed", word: "Get dressed", emoji: "👕" },
      ],
    });

    expect(routine.steps.map((step) => step.purpose)).toEqual([
      "keep your smile clean",
      undefined,
    ]);
  });

  it("keeps the purpose of a step a parent adds", () => {
    const routine = morningRoutine().addStep({ ...packBag, purpose: "carry your books" });

    expect(routine.steps.at(-1)?.purpose).toBe("carry your books");
  });

  it.each([
    ["the whole word", "Brush teeth"],
    ["one of its words", "keep your teeth clean"],
    ["a word in another case", "keep your TEETH clean"],
  ])("rejects a purpose that names its own step (%s)", (_case, purpose) => {
    const brushTeeth = { id: "brush-teeth", word: "Brush teeth", emoji: "🪥", purpose };

    expect(() => Routine.create({ name: "Morning", steps: [brushTeeth] })).toThrow(
      PurposeNamesStepError,
    );
    expect(() => Routine.create({ name: "Morning", steps: [] }).addStep(brushTeeth)).toThrow(
      PurposeNamesStepError,
    );
  });

  it("allows short words such as 'up' to appear in a purpose", () => {
    const wakeUp = { id: "wake-up", word: "Wake up", emoji: "⏰", purpose: "get up and open your eyes" };

    expect(() => Routine.create({ name: "Morning", steps: [wakeUp] })).not.toThrow();
  });
});

describe("Routine — a new day", () => {
  const stepsInOrder = (routine: Routine) =>
    routine.steps.map((step) => `${step.emoji} ${step.word}`);

  it("clears every tick", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .complete("brush-teeth")
      .complete("get-dressed")
      .complete("eat-breakfast")
      .startNewDay();

    expect(routine.progress).toEqual({ completed: 0, total: 4 });
    expect(routine.isDone).toBe(false);
    expect(routine.nextStep?.word).toBe("Wake up");
  });

  it("keeps the name, the steps and their order, including a parent's edits", () => {
    const edited = morningRoutine()
      .complete("wake-up")
      .addStep({ id: "pack-bag", word: "Pack bag", emoji: "🎒" })
      .removeStep("get-dressed")
      .moveStep("eat-breakfast", 0);

    const routine = edited.startNewDay();

    expect(routine.name).toBe("Morning");
    expect(stepsInOrder(routine)).toEqual([
      "🥣 Eat breakfast",
      "⏰ Wake up",
      "🪥 Brush teeth",
      "🎒 Pack bag",
    ]);
    expect(routine.steps.map((step) => step.id)).toEqual([
      "eat-breakfast",
      "wake-up",
      "brush-teeth",
      "pack-bag",
    ]);
    expect(routine.steps.some((step) => step.isCompleted)).toBe(false);
  });

  it("leaves the original routine unchanged", () => {
    const original = morningRoutine().complete("wake-up");

    original.startNewDay();

    expect(original.progress).toEqual({ completed: 1, total: 4 });
  });
});

describe("Routine — a parent sets what a step is for", () => {
  it("gives an existing step a purpose", () => {
    const routine = morningRoutine().setPurpose("brush-teeth", "keep your smile clean");

    expect(routine.steps[1]?.purpose).toBe("keep your smile clean");
  });

  it("replaces a purpose the step already had", () => {
    const routine = morningRoutine()
      .setPurpose("brush-teeth", "keep your smile clean")
      .setPurpose("brush-teeth", "have fresh breath");

    expect(routine.steps[1]?.purpose).toBe("have fresh breath");
  });

  it.each([
    ["undefined", undefined],
    ["an empty text", ""],
    ["only spaces", "   "],
  ])("removes the purpose when given %s", (_case, purpose) => {
    const routine = morningRoutine()
      .setPurpose("brush-teeth", "keep your smile clean")
      .setPurpose("brush-teeth", purpose);

    expect(routine.steps[1]?.purpose).toBeUndefined();
  });

  it("rejects a purpose that names its own step and changes nothing", () => {
    const routine = morningRoutine().setPurpose("brush-teeth", "keep your smile clean");

    expect(() => routine.setPurpose("brush-teeth", "clean your teeth")).toThrow(
      PurposeNamesStepError,
    );
    expect(routine.steps[1]?.purpose).toBe("keep your smile clean");
  });

  it("rejects a step that is not in the routine", () => {
    expect(() => morningRoutine().setPurpose("feed-the-cat", "the cat is hungry")).toThrow(
      UnknownStepError,
    );
  });

  it("keeps the ticks and the order of the steps", () => {
    const routine = morningRoutine()
      .complete("wake-up")
      .setPurpose("brush-teeth", "keep your smile clean");

    expect(routine.steps.map((step) => [step.id, step.isCompleted])).toEqual([
      ["wake-up", true],
      ["brush-teeth", false],
      ["get-dressed", false],
      ["eat-breakfast", false],
    ]);
  });
});

describe("Routine — a purpose is tidied up", () => {
  it("trims the spaces around a purpose", () => {
    const created = Routine.create({
      name: "Morning",
      steps: [{ ...packBag, purpose: "  carry your books  " }],
    });
    const added = morningRoutine().addStep({ ...packBag, purpose: "  carry your books  " });
    const set = morningRoutine().setPurpose("brush-teeth", "  keep your smile clean ");

    expect(created.steps[0]?.purpose).toBe("carry your books");
    expect(added.steps.at(-1)?.purpose).toBe("carry your books");
    expect(set.steps[1]?.purpose).toBe("keep your smile clean");
  });

  it.each([
    ["an empty text", ""],
    ["only spaces", "   "],
  ])("treats %s as no purpose", (_case, purpose) => {
    const created = Routine.create({ name: "Morning", steps: [{ ...packBag, purpose }] });
    const added = morningRoutine().addStep({ ...packBag, purpose });

    expect(created.steps[0]?.purpose).toBeUndefined();
    expect(added.steps.at(-1)?.purpose).toBeUndefined();
  });
});
