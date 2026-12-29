import { expect, test } from 'vitest';
import { audibleRange, SILENCE_THRESHOLD } from './audio-trim';

test('leading and trailing silence are trimmed at the 0.015 threshold', () => {
  const samples = new Float32Array(1000);
  samples[200] = 0.2;
  samples[201] = 0.4;
  samples[700] = 0.3;
  const range = audibleRange(samples, 1000, SILENCE_THRESHOLD);
  expect(range.startSec).toBeCloseTo(0.2);
  expect(range.endSec).toBeCloseTo(0.701);
  expect(range.durationSec).toBeCloseTo(0.501);
});

test('quiet noise below the threshold does not count as speech start', () => {
  const samples = new Float32Array(100);
  samples.fill(0.01);
  samples[40] = 0.02;
  const range = audibleRange(samples, 100, SILENCE_THRESHOLD);
  expect(range.startSec).toBeCloseTo(0.4);
});

test('a fully silent buffer keeps the original duration', () => {
  const range = audibleRange(new Float32Array(50), 50);
  expect(range.startSec).toBe(0);
  expect(range.durationSec).toBe(1);
});
