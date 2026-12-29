import { afterEach, expect, test, vi } from 'vitest';
import {
  ANDROID_TTS_LEAD_MS,
  LISTEN_LETTER_PAUSE_MS,
  LISTEN_PAUSE_MS,
  LISTEN_WORD_PAUSE_MS,
  LISTEN_LETTER_STEP_MS,
  listenClipPauseMs,
  createSpeechStartGate,
  listenPauseAfter,
  speechHighlightDelayMs,
} from './speech-sync';

afterEach(() => {
  vi.useRealTimers();
});

test('Android speech waits about 220ms unless a boundary arrives first', () => {
  expect(speechHighlightDelayMs('Mozilla/5.0 (Linux; Android 14) Chrome/120')).toBe(ANDROID_TTS_LEAD_MS);
  expect(speechHighlightDelayMs('Mozilla/5.0 (Macintosh) Chrome/120')).toBe(0);
  expect(LISTEN_PAUSE_MS).toBe(LISTEN_LETTER_PAUSE_MS);
  // v41 calm pacing: word pause longer, letter step ~820ms total.
  expect(LISTEN_WORD_PAUSE_MS).toBeGreaterThanOrEqual(500);
  expect(LISTEN_WORD_PAUSE_MS).toBeLessThanOrEqual(700);
  expect(LISTEN_LETTER_PAUSE_MS).toBeGreaterThanOrEqual(360);
  expect(LISTEN_LETTER_PAUSE_MS).toBeLessThanOrEqual(480);
  expect(listenPauseAfter('word')).toBe(LISTEN_WORD_PAUSE_MS);
  expect(listenPauseAfter('letter')).toBe(LISTEN_LETTER_PAUSE_MS);
});

test('a boundary starts the highlight immediately and cancels the fallback timer', () => {
  vi.useFakeTimers();
  const starts: number[] = [];
  const gate = createSpeechStartGate({
    delayMs: ANDROID_TTS_LEAD_MS,
    onAudibleStart: () => starts.push(Date.now()),
  });
  gate.onStart();
  expect(starts).toHaveLength(0);
  gate.onBoundary();
  expect(starts).toHaveLength(1);
  vi.advanceTimersByTime(ANDROID_TTS_LEAD_MS);
  expect(starts).toHaveLength(1);
});

test('the fallback timer highlights if Android never fires a boundary', () => {
  vi.useFakeTimers();
  let started = false;
  const gate = createSpeechStartGate({
    delayMs: ANDROID_TTS_LEAD_MS,
    onAudibleStart: () => { started = true; },
  });
  gate.onStart();
  vi.advanceTimersByTime(ANDROID_TTS_LEAD_MS - 1);
  expect(started).toBe(false);
  vi.advanceTimersByTime(1);
  expect(started).toBe(true);
});

test('onend or cancel before the fallback never lights the highlight', () => {
  vi.useFakeTimers();
  let started = false;
  const ended = createSpeechStartGate({
    delayMs: ANDROID_TTS_LEAD_MS,
    onAudibleStart: () => { started = true; },
  });
  ended.onStart();
  ended.onEnd();
  vi.advanceTimersByTime(ANDROID_TTS_LEAD_MS + 20);
  expect(started).toBe(false);

  const cancelled = createSpeechStartGate({
    delayMs: ANDROID_TTS_LEAD_MS,
    onAudibleStart: () => { started = true; },
  });
  cancelled.onStart();
  cancelled.cancel();
  vi.advanceTimersByTime(ANDROID_TTS_LEAD_MS + 20);
  expect(started).toBe(false);
});

test('recorded letter step is clip plus breath, near the calm target', () => {
  // Fresa es female audible durations measured 2026-12-29.
  for (const audible of [394, 416, 193, 412, 157]) {
    const step = audible + listenClipPauseMs('letter', audible);
    expect(step).toBeGreaterThanOrEqual(700);
    expect(step).toBeLessThanOrEqual(900);
  }
  expect(394 + listenClipPauseMs('letter', 394)).toBe(LISTEN_LETTER_STEP_MS);
  expect(listenClipPauseMs('letter', 900)).toBe(240);
  expect(listenClipPauseMs('word', 482)).toBe(LISTEN_WORD_PAUSE_MS);
});
