/** What a device can do with sound. `createBrowserSoundOutput` is the real one; tests pass a fake. */
export type SoundOutput = {
  /** Resolves to true once the clip is playing, or false when it can't play. */
  readonly playClip: (url: string) => Promise<boolean>;
  /** Reads `text` aloud with the device's own voice. False when it has none for `locale`. */
  readonly speak: (text: string, locale: string) => boolean;
  readonly stop: () => void;
};

/** Recorded clips: locale, then the exact text, to the clip's address. */
export type Clips = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** How a text was said. "silent" also covers a text that newer words or `stop` cut off. */
export type Spoken = "clip" | "voice" | "silent";

export type Speaker = {
  readonly say: (text: string, locale: string) => Promise<Spoken>;
  readonly stop: () => void;
};

const findClip = (clips: Clips, locale: string, text: string): string | undefined => {
  const ofLocale = Object.hasOwn(clips, locale) ? clips[locale] : undefined;
  return ofLocale && Object.hasOwn(ofLocale, text) ? ofLocale[text] : undefined;
};

/** Says a text with its recorded clip, or with the device's voice when there is no clip that plays. */
export const createSpeaker = (output: SoundOutput, clips: Clips = {}): Speaker => {
  let latest = 0;

  const stop = () => {
    latest++;
    output.stop();
  };

  return {
    stop,
    say: async (text, locale) => {
      stop();
      const turn = latest;
      if (text.trim() === "") return "silent";
      const clip = findClip(clips, locale, text);
      if (clip !== undefined) {
        const played = await output.playClip(clip);
        if (turn !== latest) return "silent";
        if (played) return "clip";
      }
      return output.speak(text, locale) ? "voice" : "silent";
    },
  };
};
