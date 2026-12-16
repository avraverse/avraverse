import type { Routine } from "../domain";

/**
 * Saves and loads the family's routine: its name and steps, in order.
 * Ticks are not part of it; they belong to a day (see `RoutineProgressStore`).
 */
export interface RoutineStore {
  /** The saved routine, or undefined when nothing is saved or the saved data is broken. */
  load(): Routine | undefined;
  save(routine: Routine): void;
}
