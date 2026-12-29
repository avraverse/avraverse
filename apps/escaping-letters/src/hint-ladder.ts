// Hint ladder for one word (Fabio, 2026-12-29):
// - The hint button starts LOCKED for every word. It unlocks only after at
//   least 2 missed tries on the current word, so kids think first.
// - Hint 1: highlight/wiggle the next correct tile only. No letters shown.
// - Hint 2: say the complete word aloud. Still no letters shown.
// - Hint 3: only now show all the letters in the letters-to-discover block.
// Correct taps never re-lock an unlocked hint mid-word (that would punish
// progress); misses and stage reset when the next word starts.
export const HINT_UNLOCK_MISSES = 2;

export interface HintLadder {
  misses: number;
  /** 0 = no hint used yet, 1/2/3 = last hint stage shown. */
  stage: number;
}

export const freshHintLadder = (): HintLadder => ({ misses: 0, stage: 0 });

export function hintUnlocked(ladder: HintLadder): boolean {
  return ladder.misses >= HINT_UNLOCK_MISSES;
}

/** Missed tries still needed before the hint unlocks (0 when unlocked). */
export function missesToUnlock(ladder: HintLadder): number {
  return Math.max(0, HINT_UNLOCK_MISSES - ladder.misses);
}

export function registerMiss(ladder: HintLadder): HintLadder {
  return { ...ladder, misses: ladder.misses + 1 };
}

/**
 * Advance to the next hint stage. Returns null while locked so the caller
 * cannot reveal anything early. Stage caps at 3 (reveal); pressing again
 * repeats stage 3.
 */
export function nextHintStage(ladder: HintLadder): { ladder: HintLadder; stage: number } | null {
  if (!hintUnlocked(ladder)) return null;
  const stage = Math.min(3, ladder.stage + 1);
  return { ladder: { ...ladder, stage }, stage };
}

/** Letters may be shown in the target block only from stage 3. */
export function hintRevealsLetters(ladder: HintLadder): boolean {
  return ladder.stage >= 3;
}
