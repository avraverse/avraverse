export interface Step {
  readonly id: string;
  readonly word: string;
  readonly emoji: string;
  readonly isCompleted: boolean;
}

export class Routine {
  private constructor(
    readonly name: string,
    readonly steps: readonly Step[],
  ) {}

  static create(props: {
    name: string;
    steps: { id: string; word: string; emoji: string }[];
  }): Routine {
    return new Routine(
      props.name,
      props.steps.map((step) => ({ ...step, isCompleted: false })),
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

  get progress(): { completed: number; total: number } {
    return {
      completed: this.steps.filter((step) => step.isCompleted).length,
      total: this.steps.length,
    };
  }

  get isDone(): boolean {
    return this.steps.every((step) => step.isCompleted);
  }
}
