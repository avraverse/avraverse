import { describe, expect, test } from 'vitest';
import {
  freshHintLadder, hintRevealsLetters, hintUnlocked, hintWaitSeconds,
  missesToUnlock, nextHintStage, registerMiss,
} from './hint-ladder';

const T0 = 1_000_000;
describe('hint ladder anti-farming (v45)', () => {
  test('rapid or repeated wrong taps do not count as genuine tries', () => {
    let l = freshHintLadder(T0);
    l = registerMiss(l, 'a', T0 + 1000);
    l = registerMiss(l, 'b', T0 + 1200); // too fast
    l = registerMiss(l, 'a', T0 + 5000); // same tile again
    expect(l.misses).toBe(1);
    expect(missesToUnlock(l)).toBe(1);
    l = registerMiss(l, 'b', T0 + 6000);
    expect(l.misses).toBe(2);
  });
  test('2 genuine misses still wait for thinking time; 45s solo unlocks', () => {
    let l = freshHintLadder(T0);
    l = registerMiss(registerMiss(l, 'a', T0 + 1000), 'b', T0 + 3000);
    expect(hintUnlocked(l, T0 + 5000)).toBe(false);
    expect(hintWaitSeconds(l, T0 + 5000)).toBe(15);
    expect(nextHintStage(l, T0 + 5000)).toBeNull();
    expect(hintUnlocked(l, T0 + 20_000)).toBe(true);
    expect(hintUnlocked(freshHintLadder(T0), T0 + 45_000)).toBe(true);
  });
  test('escalating cooldown between stages 15s then 30s', () => {
    let l = freshHintLadder(T0);
    l = registerMiss(registerMiss(l, 'a', T0 + 1000), 'b', T0 + 3000);
    const s1 = nextHintStage(l, T0 + 20_000); expect(s1?.stage).toBe(1);
    l = s1?.ladder ?? l;
    expect(hintWaitSeconds(l, T0 + 20_000)).toBe(15);
    expect(nextHintStage(l, T0 + 30_000)).toBeNull();
    const s2 = nextHintStage(l, T0 + 35_000); expect(s2?.stage).toBe(2);
    l = s2?.ladder ?? l;
    expect(hintRevealsLetters(l)).toBe(false);
    expect(hintWaitSeconds(l, T0 + 35_000)).toBe(30);
    const s3 = nextHintStage(l, T0 + 65_000); expect(s3?.stage).toBe(3);
    expect(hintRevealsLetters(s3?.ladder ?? l)).toBe(true);
  });
  test('fresh word resets everything', () => {
    expect(freshHintLadder(T0)).toEqual({ misses: 0, stage: 0, startedAt: T0, lastMissAt: 0, missedPieces: [], lastHintAt: 0 });
  });
});
