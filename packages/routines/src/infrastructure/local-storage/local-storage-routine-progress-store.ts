import type { RoutineProgressStore } from "../../application";

interface SavedProgress {
  date: string;
  completedStepIds: string[];
}

const isSavedProgress = (value: unknown): value is SavedProgress => {
  if (typeof value !== "object" || value === null) return false;
  const { date, completedStepIds } = value as Record<string, unknown>;
  return (
    typeof date === "string" &&
    Array.isArray(completedStepIds) &&
    completedStepIds.every((id) => typeof id === "string")
  );
};

/**
 * Keeps one day of progress under a single key. Saving a new day replaces the
 * old one, so past days never pile up.
 */
export class LocalStorageRoutineProgressStore implements RoutineProgressStore {
  constructor(
    private readonly storage: Storage,
    private readonly key = "avraverse.routines.my-day.progress",
  ) {}

  load(date: string): readonly string[] {
    const raw = this.storage.getItem(this.key);
    if (raw === null) return [];
    try {
      const saved: unknown = JSON.parse(raw);
      return isSavedProgress(saved) && saved.date === date ? saved.completedStepIds : [];
    } catch {
      return [];
    }
  }

  save(date: string, completedStepIds: readonly string[]): void {
    const saved: SavedProgress = { date, completedStepIds: [...completedStepIds] };
    this.storage.setItem(this.key, JSON.stringify(saved));
  }
}
