// Android Chrome fires speechSynthesis onstart when the utterance is queued,
// often 250-350ms before sound leaves the speaker. Treat the first boundary
// as the real start, and fall back to a short delay when no boundary arrives.

export const ANDROID_TTS_LEAD_MS = 220;
// v41 pacing (Fabio v40 phone test: too fast, robotic). Listen is a
// teaching moment, not a race: each letter gets its clip plus a natural
// breath so the total step lands near 820ms, and the karaoke highlight
// starts with the clip and dwells through the breath.
/** Pause after the opening/closing whole word, before the letters. */
export const LISTEN_WORD_PAUSE_MS = 600;
/** TTS-path pause after each letter (utterance length unknown). */
export const LISTEN_LETTER_PAUSE_MS = 420;
/** Target total per-letter step: audible clip + breath pause. */
export const LISTEN_LETTER_STEP_MS = 820;
/** Breath pause bounds around a recorded letter clip. */
export const LISTEN_LETTER_BREATH_MIN_MS = 240;
export const LISTEN_LETTER_BREATH_MAX_MS = 560;
/** @deprecated Use LISTEN_LETTER_PAUSE_MS. Kept so older tests can migrate. */
export const LISTEN_PAUSE_MS = LISTEN_LETTER_PAUSE_MS;

export function listenPauseAfter(kind: 'word' | 'letter'): number {
  return kind === 'word' ? LISTEN_WORD_PAUSE_MS : LISTEN_LETTER_PAUSE_MS;
}

/**
 * Breath pause after a recorded clip so clip + pause ~= one calm step.
 * Short clips (es A ~157ms audible) get the max breath; long clips keep
 * at least the min breath. Word clips always get the longer word pause.
 */
export function listenClipPauseMs(kind: 'word' | 'letter', audibleMs: number): number {
  if (kind === 'word') return LISTEN_WORD_PAUSE_MS;
  const breath = LISTEN_LETTER_STEP_MS - Math.max(0, audibleMs);
  return Math.min(LISTEN_LETTER_BREATH_MAX_MS, Math.max(LISTEN_LETTER_BREATH_MIN_MS, breath));
}

export function isAndroidSpeech(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /Android/i.test(userAgent);
}

export function speechHighlightDelayMs(userAgent?: string): number {
  return isAndroidSpeech(userAgent) ? ANDROID_TTS_LEAD_MS : 0;
}

export function createSpeechStartGate(options: {
  delayMs: number;
  onAudibleStart: () => void;
}): {
  onStart: () => void;
  onBoundary: () => void;
  onEnd: () => void;
  cancel: () => void;
} {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let started = false;
  const clear = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const fire = (): void => {
    if (started) return;
    started = true;
    clear();
    options.onAudibleStart();
  };
  return {
    onStart: () => {
      if (started) return;
      if (options.delayMs <= 0) {
        fire();
        return;
      }
      clear();
      timer = setTimeout(fire, options.delayMs);
    },
    onBoundary: () => fire(),
    onEnd: () => clear(),
    cancel: () => {
      started = true;
      clear();
    },
  };
}
