/** Saves and loads which steps were completed on a given day ("YYYY-MM-DD"). */
export interface RoutineProgressStore {
  load(date: string): readonly string[];
  save(date: string, completedStepIds: readonly string[]): void;
}
