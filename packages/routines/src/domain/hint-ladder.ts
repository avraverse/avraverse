import type { Routine, Step } from "./routine";

/**
 * Help after a wrong guess. It never holds the next step itself.
 * Level 1: the last step done. Level 2: also what the next step is for.
 * Level 3: also the step that comes after the next one.
 */
export interface Hint {
  readonly level: 1 | 2 | 3;
  readonly justDid?: Step;
  readonly purpose?: string;
  readonly comesBefore?: Step;
}

/** Counts wrong guesses on the current step; a right guess starts over. */
export class HintLadder {
  private constructor(private readonly wrongGuesses: number) {}

  static start(): HintLadder {
    return new HintLadder(0);
  }

  afterGuess(routine: Routine, stepId: string): { ladder: HintLadder; hint?: Hint } {
    const next = routine.nextStep;
    if (!next || next.id === stepId) return { ladder: HintLadder.start() };

    const wrongGuesses = this.wrongGuesses + 1;
    const justDid = routine.reminderAfterGuess(stepId);
    const ladder = new HintLadder(wrongGuesses);

    if (wrongGuesses === 1) return { ladder, hint: { level: 1, justDid } };
    if (wrongGuesses === 2 && next.purpose !== undefined) {
      return { ladder, hint: { level: 2, justDid, purpose: next.purpose } };
    }
    const comesBefore = routine.steps[routine.steps.indexOf(next) + 1];
    return { ladder, hint: { level: 3, justDid, comesBefore } };
  }
}
