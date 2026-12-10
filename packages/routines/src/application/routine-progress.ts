import type { Routine } from "../domain";
import type { RoutineProgressStore } from "./routine-progress-store";

/** Replays the steps saved for `date`; another day's progress is not loaded. */
export const restoreProgress = (
  routine: Routine,
  store: RoutineProgressStore,
  date: string,
): Routine => store.load(date).reduce((restored, stepId) => restored.complete(stepId), routine);

/** Completes a step and saves the completed steps for `date`. */
export const completeStep = (
  routine: Routine,
  stepId: string,
  store: RoutineProgressStore,
  date: string,
): Routine => {
  const completed = routine.complete(stepId);
  store.save(
    date,
    completed.steps.filter((step) => step.isCompleted).map((step) => step.id),
  );
  return completed;
};

/** The local calendar day as "YYYY-MM-DD" (local time, not UTC). */
export const localDate = (now: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
