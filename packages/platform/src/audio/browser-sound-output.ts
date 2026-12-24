import type { SoundOutput } from "./speaker";

type Voice = Pick<SpeechSynthesisVoice, "lang" | "localService">;

/** "es_ES" (Android) and "es-ES" are the same language. */
const normalise = (lang: string): string => lang.replace("_", "-").toLowerCase();
const languageOf = (lang: string): string => normalise(lang).split("-")[0] ?? "";

/**
 * A voice for `locale` that works on the device itself. Some browsers also offer voices that
 * send the text to a server; those are never used, because the text can come from a family.
 */
export const pickPrivateVoice = <V extends Voice>(
  voices: readonly V[],
  locale: string,
): V | undefined => {
  const usable = voices.filter(
    (voice) => voice.localService && languageOf(voice.lang) === languageOf(locale),
  );
  return usable.find((voice) => normalise(voice.lang) === normalise(locale)) ?? usable[0];
};

/** Sound through the browser. Create it when the app starts: browsers load their voices late. */
export const createBrowserSoundOutput = (): SoundOutput => {
  const synthesis = "speechSynthesis" in globalThis ? globalThis.speechSynthesis : undefined;
  synthesis?.getVoices();
  let playing: HTMLAudioElement | undefined;

  return {
    playClip: async (url) => {
      const audio = new Audio(url);
      playing = audio;
      try {
        await audio.play();
        return true;
      } catch {
        return false;
      }
    },
    speak: (text, locale) => {
      const voice = pickPrivateVoice(synthesis?.getVoices() ?? [], locale);
      if (!synthesis || !voice) return false;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      synthesis.speak(utterance);
      return true;
    },
    stop: () => {
      playing?.pause();
      playing = undefined;
      synthesis?.cancel();
    },
  };
};
