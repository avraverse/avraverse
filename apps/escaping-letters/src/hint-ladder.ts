// Hint ladder for one word (Fabio, 2026-12-29; anti-farming v45):
// - Locked at word start. Unlocks only after genuine thinking: 2 genuine
//   misses (different tiles, spaced out -- rapid tapping the same wrong
//   tiles to farm the hint does not count) AND 20s on the word, or 45s of
//   thinking with no misses. Writing everything down and unlocking in
//   seconds no longer works.
// - Between stages an escalating cooldown: stage 2 waits 15s after
//   stage 1, stage 3 (reveal) waits 30s after stage 2.
// - Hint 1: highlight next tile. Hint 2: say whole word. Hint 3: reveal.
export const HINT_UNLOCK_MISSES = 2;
export const HINT_THINK_MS = 20_000;
export const HINT_SOLO_MS = 45_000;
export const HINT_MISS_SPACING_MS = 800;
export const HINT_STAGE_COOLDOWN_MS = [0, 15_000, 30_000];

export interface HintLadder {
  misses: number;
  stage: number;
  startedAt: number;
  lastMissAt: number;
  missedPieces: string[];
  lastHintAt: number;
}
export const freshHintLadder = (now = Date.now()): HintLadder => ({
  misses: 0, stage: 0, startedAt: now, lastMissAt: 0, missedPieces: [], lastHintAt: 0,
});
export function hintUnlocked(ladder: HintLadder, now = Date.now()): boolean {
  const elapsed = now - ladder.startedAt;
  return elapsed >= HINT_SOLO_MS || (ladder.misses >= HINT_UNLOCK_MISSES && elapsed >= HINT_THINK_MS);
}
export function missesToUnlock(ladder: HintLadder): number {
  return Math.max(0, HINT_UNLOCK_MISSES - ladder.misses);
}
/** Seconds until the next hint stage may be taken (0 = available now). */
export function hintWaitSeconds(ladder: HintLadder, now = Date.now()): number {
  if (ladder.stage >= 3) return 0;
  let readyAt: number;
  if (ladder.stage === 0) {
    readyAt = ladder.misses >= HINT_UNLOCK_MISSES
      ? Math.min(ladder.startedAt + HINT_THINK_MS, ladder.startedAt + HINT_SOLO_MS)
      : ladder.startedAt + HINT_SOLO_MS;
  } else {
    readyAt = ladder.lastHintAt + (HINT_STAGE_COOLDOWN_MS[ladder.stage] ?? 0);
  }
  return Math.max(0, Math.ceil((readyAt - now) / 1000));
}
export function registerMiss(ladder: HintLadder, pieceId?: string, now = Date.now()): HintLadder {
  const repeated = pieceId !== undefined && ladder.missedPieces.includes(pieceId);
  const tooFast = ladder.lastMissAt > 0 && now - ladder.lastMissAt < HINT_MISS_SPACING_MS;
  if (repeated || tooFast) return ladder; // farming taps are not genuine tries
  return {
    ...ladder,
    misses: ladder.misses + 1,
    lastMissAt: now,
    missedPieces: pieceId ? [...ladder.missedPieces, pieceId] : ladder.missedPieces,
  };
}
export function nextHintStage(ladder: HintLadder, now = Date.now()): { ladder: HintLadder; stage: number } | null {
  if (!hintUnlocked(ladder, now) || hintWaitSeconds(ladder, now) > 0) return null;
  const stage = Math.min(3, ladder.stage + 1);
  return { ladder: { ...ladder, stage, lastHintAt: now }, stage };
}
export function hintRevealsLetters(ladder: HintLadder): boolean {
  return ladder.stage >= 3;
}
