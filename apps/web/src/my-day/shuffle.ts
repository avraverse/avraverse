import type { Step } from "@avraverse/routines";

/** Returns the steps in a new order; injected so tests can choose the order. */
export type Shuffle = (steps: readonly Step[]) => Step[];

/** Fisher–Yates shuffle with Math.random (fine for a game, not for security). */
export const shuffleRandomly = <T>(items: readonly T[]): T[] => {
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j] as T, mixed[i] as T];
  }
  return mixed;
};
