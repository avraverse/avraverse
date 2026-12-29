// Android Chrome fires speechSynthesis onstart when the utterance is queued,
// often 250-350ms before sound leaves the speaker. Treat the first boundary
// as the real start, and fall back to a short delay when no boundary arrives.

export const ANDROID_TTS_LEAD_MS = 220;
/** Pause after the opening whole word, before the first letter. */
export const LISTEN_WORD_PAUSE_MS = 450;
/** Clean silence after each letter finishes, before the next letter. */
export const LISTEN_LETTER_PAUSE_MS = 400;
/** @deprecated Use LISTEN_LETTER_PAUSE_MS. Kept so older tests can migrate. */
export const LISTEN_PAUSE_MS = LISTEN_LETTER_PAUSE_MS;

export function listenPauseAfter(kind: 'word' | 'letter'): number {
  return kind === 'word' ? LISTEN_WORD_PAUSE_MS : LISTEN_LETTER_PAUSE_MS;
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
