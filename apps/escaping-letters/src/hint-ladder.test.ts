import { describe, expect, test } from 'vitest';
import {
  freshHintLadder,
  hintRevealsLetters,
  hintUnlocked,
  missesToUnlock,
  nextHintStage,
  registerMiss,
} from './hint-ladder';

describe('hint ladder', () => {
  test('locked at word start, unlocks at 2 misses', () => {
    let ladder = freshHintLadder();
    expect(hintUnlocked(ladder)).toBe(false);
    expect(missesToUnlock(ladder)).toBe(2);
    expect(nextHintStage(ladder)).toBeNull();
    ladder = registerMiss(ladder);
    expect(hintUnlocked(ladder)).toBe(false);
    expect(missesToUnlock(ladder)).toBe(1);
    expect(nextHintStage(ladder)).toBeNull();
    ladder = registerMiss(ladder);
    expect(hintUnlocked(ladder)).toBe(true);
    expect(missesToUnlock(ladder)).toBe(0);
  });

  test('stage order: 1 highlight, 2 say word, 3 reveal letters', () => {
    let ladder = registerMiss(registerMiss(freshHintLadder()));
    const s1 = nextHintStage(ladder);
    expect(s1?.stage).toBe(1);
    ladder = s1?.ladder ?? ladder;
    expect(hintRevealsLetters(ladder)).toBe(false);
    const s2 = nextHintStage(ladder);
    expect(s2?.stage).toBe(2);
    ladder = s2?.ladder ?? ladder;
    expect(hintRevealsLetters(ladder)).toBe(false);
    const s3 = nextHintStage(ladder);
    expect(s3?.stage).toBe(3);
    ladder = s3?.ladder ?? ladder;
    expect(hintRevealsLetters(ladder)).toBe(true);
    // Further presses stay at reveal, never wrap back.
    expect(nextHintStage(ladder)?.stage).toBe(3);
  });

  test('a fresh word resets misses and stage', () => {
    const ladder = freshHintLadder();
    expect(ladder).toEqual({ misses: 0, stage: 0 });
    expect(hintUnlocked(ladder)).toBe(false);
  });
});
