import type { RoutineStore } from "../../application";
import { Routine } from "../../domain";

interface SavedStep {
  id: string;
  word: string;
  emoji: string;
  purpose?: string;
}

interface SavedRoutine {
  name: string;
  steps: SavedStep[];
}

const isSavedStep = (value: unknown): value is SavedStep => {
  if (typeof value !== "object" || value === null) return false;
  const { id, word, emoji, purpose } = value as Record<string, unknown>;
  return (
    typeof id === "string" &&
    typeof word === "string" &&
    typeof emoji === "string" &&
    (purpose === undefined || typeof purpose === "string")
  );
};

const isSavedRoutine = (value: unknown): value is SavedRoutine => {
  if (typeof value !== "object" || value === null) return false;
  const { name, steps } = value as Record<string, unknown>;
  return typeof name === "string" && Array.isArray(steps) && steps.every(isSavedStep);
};

/** Keeps the family's routine (name and steps, no ticks) under a single key. */
export class LocalStorageRoutineStore implements RoutineStore {
  constructor(
    private readonly storage: Storage,
    private readonly key = "avraverse.routines.my-day.routine",
  ) {}

  load(): Routine | undefined {
    const raw = this.storage.getItem(this.key);
    if (raw === null) return undefined;
    try {
      const saved: unknown = JSON.parse(raw);
      if (!isSavedRoutine(saved)) return undefined;
      // Rebuilt step by step so the domain rules apply (e.g. duplicate ids throw).
      return saved.steps.reduce(
        (routine, { id, word, emoji, purpose }) => routine.addStep({ id, word, emoji, purpose }),
        Routine.create({ name: saved.name, steps: [] }),
      );
    } catch {
      return undefined;
    }
  }

  save(routine: Routine): void {
    const saved: SavedRoutine = {
      name: routine.name,
      steps: routine.steps.map(({ id, word, emoji, purpose }) => ({ id, word, emoji, purpose })),
    };
    this.storage.setItem(this.key, JSON.stringify(saved));
  }
}
