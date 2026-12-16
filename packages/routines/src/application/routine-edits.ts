import type { Routine } from "../domain";
import type { RoutineStore } from "./routine-store";

/** The saved routine, or `fallback` when nothing is saved or the saved data is broken. */
export const restoreRoutine = (store: RoutineStore, fallback: Routine): Routine =>
  store.load() ?? fallback;

/**
 * Applies a parent's edit and saves the steps, without ticks. A rejected edit throws
 * the domain error and saves nothing. Returns the edited routine with its ticks.
 */
export const editRoutine = (
  routine: Routine,
  change: (current: Routine) => Routine,
  store: RoutineStore,
): Routine => {
  const edited = change(routine);
  store.save(edited.startNewDay());
  return edited;
};
