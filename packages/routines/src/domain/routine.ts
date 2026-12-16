import {
  DuplicateStepError,
  PositionOutOfRangeError,
  PurposeNamesStepError,
  UnknownStepError,
} from "./routine-errors";

export interface Step {
  readonly id: string;
  readonly word: string;
  readonly emoji: string;
  /** What the step is for, used as a hint; it never names the step itself. */
  readonly purpose?: string;
  readonly isCompleted: boolean;
}

type NewStep = { id: string; word: string; emoji: string; purpose?: string };

const wordsOf = (text: string): string[] => text.toLowerCase().match(/\p{L}+/gu) ?? [];

/** A purpose is trimmed; a blank one means no purpose. */
const tidyPurpose = (purpose: string | undefined): string | undefined =>
  purpose?.trim() || undefined;

/**
 * Returns the step with its purpose tidied up. A purpose may not contain any word
 * (3+ letters) of its step's own word.
 */
const withCheckedPurpose = <S extends NewStep>(step: S): S => {
  const purpose = tidyPurpose(step.purpose);
  const { purpose: _, ...rest } = step;
  if (purpose === undefined) return rest as S;
  const purposeWords = new Set(wordsOf(purpose));
  if (wordsOf(step.word).some((word) => word.length >= 3 && purposeWords.has(word))) {
    throw new PurposeNamesStepError(step.id);
  }
  return { ...rest, purpose } as S;
};

export class Routine {
  private constructor(
    readonly name: string,
    readonly steps: readonly Step[],
  ) {}

  static create(props: {
    name: string;
    steps: NewStep[];
  }): Routine {
    const steps = props.steps.map(withCheckedPurpose);
    return new Routine(
      props.name,
      steps.map((step) => ({ ...step, isCompleted: false })),
    );
  }

  complete(stepId: string): Routine {
    return new Routine(
      this.name,
      this.steps.map((step) =>
        step.id === stepId ? { ...step, isCompleted: true } : step,
      ),
    );
  }

  /** A new day starts with nothing ticked; the steps and their order stay. */
  startNewDay(): Routine {
    return new Routine(
      this.name,
      this.steps.map((step) => ({ ...step, isCompleted: false })),
    );
  }

  addStep(newStep: NewStep): Routine {
    const step = withCheckedPurpose(newStep);
    if (this.steps.some((existing) => existing.id === step.id)) {
      throw new DuplicateStepError(step.id);
    }
    return new Routine(this.name, [
      ...this.steps,
      { ...step, isCompleted: false },
    ]);
  }

  /** Sets what a step is for; a blank or missing purpose removes it. Ticks and order stay. */
  setPurpose(stepId: string, purpose: string | undefined): Routine {
    const index = this.indexOf(stepId);
    const changed = withCheckedPurpose({ ...(this.steps[index] as Step), purpose });
    return new Routine(
      this.name,
      this.steps.map((step, i) => (i === index ? changed : step)),
    );
  }

  removeStep(stepId: string): Routine {
    const index = this.indexOf(stepId);
    return new Routine(
      this.name,
      this.steps.filter((_, i) => i !== index),
    );
  }

  moveStep(stepId: string, toPosition: number): Routine {
    const index = this.indexOf(stepId);
    if (
      !Number.isInteger(toPosition) ||
      toPosition < 0 ||
      toPosition >= this.steps.length
    ) {
      throw new PositionOutOfRangeError(toPosition, this.steps.length);
    }
    const steps = [...this.steps];
    const [moved] = steps.splice(index, 1) as [Step];
    steps.splice(toPosition, 0, moved);
    return new Routine(this.name, steps);
  }

  private indexOf(stepId: string): number {
    const index = this.steps.findIndex((step) => step.id === stepId);
    if (index === -1) throw new UnknownStepError(stepId);
    return index;
  }

  get progress(): { completed: number; total: number } {
    return {
      completed: this.steps.filter((step) => step.isCompleted).length,
      total: this.steps.length,
    };
  }

  /** The first step, in routine order, that is not completed yet; undefined when done. */
  get nextStep(): Step | undefined {
    return this.steps.find((step) => !step.isCompleted);
  }

  isNext(stepId: string): boolean {
    return this.nextStep?.id === stepId;
  }

  /**
   * After a wrong guess, the last step done (the one just before the next step), as memory
   * help. Nothing after a right guess, before any step is done, or once the routine is done.
   */
  reminderAfterGuess(stepId: string): Step | undefined {
    const next = this.nextStep;
    if (!next || next.id === stepId) return undefined;
    return this.steps[this.steps.indexOf(next) - 1];
  }

  get isDone(): boolean {
    return this.steps.every((step) => step.isCompleted);
  }
}
