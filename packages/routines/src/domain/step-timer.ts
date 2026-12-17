import type { Routine } from "./routine";

/** How long a step took, rounded down: whole seconds under a minute, whole minutes after. */
export interface TimeTaken {
  readonly amount: number;
  readonly unit: "second" | "minute";
}

/** Rounds down; anything under a second still reads "1 second". */
export const timeTaken = (ms: number): TimeTaken => {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return { amount: Math.max(1, seconds), unit: "second" };
  return { amount: Math.floor(seconds / 60), unit: "minute" };
};

/**
 * Times the current step from the moment its question appears to the right pick.
 * A wrong pick does not restart it. An unknown start gives no time.
 */
export class StepTimer {
  private constructor(private readonly startedAtMs: number | undefined) {}

  static unknownStart(): StepTimer {
    return new StepTimer(undefined);
  }

  static startedAt(now: number): StepTimer {
    return new StepTimer(now);
  }

  afterGuess(routine: Routine, stepId: string, now: number): { timer: StepTimer; took?: TimeTaken } {
    if (!routine.isNext(stepId)) return { timer: this };
    const timer = StepTimer.startedAt(now);
    const start = this.startedAtMs;
    if (start === undefined || now < start) return { timer };
    return { timer, took: timeTaken(now - start) };
  }
}
