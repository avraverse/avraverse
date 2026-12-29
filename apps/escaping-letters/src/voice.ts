// Listen voice: one gender for the whole word+letters sequence.
// Recorded packs are generated per language AND gender with one pinned
// voice for every letter and every word (v36), so the recorded path can
// never mix a feminine letter with a masculine word.

export type VoiceGender = 'female' | 'male';

export const VOICE_STORAGE_KEY = 'el-voice';
export const DEFAULT_VOICE: VoiceGender = 'female';

export type SpeechVoiceLike = {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
  voiceURI?: string;
};

const FEMALE_HINT =
  /female|mujer|woman|girl|femenin|féminin|feminin|weiblich|femminil|mulher|#female|\+female|\bfemale\b|monica|paulina|helena|laura|luciana|amelie|amélie|anna|alice|elsa|katja|joana|samantha|karen|moira|tessa|fiona|victoria|susan|zira|hazel|sara|lucia|lucía|marisol|penelope|isabela|x-eea|x-eee|x-sfc|x-sfb|x-gba/i;

const MALE_HINT =
  /(?<!fe)male|hombre|\bman\b|\bboy\b|masculin|männlich|maschile|maschio|#male|\+male|jorge|pablo|diego|thomas|luca|hans|joao|joão|daniel|david|mark|james|george|fred|ralph|x-eed|x-sfm|x-esc|x-iom/i;

export function isVoiceGender(value: unknown): value is VoiceGender {
  return value === 'female' || value === 'male';
}

export function loadVoicePreference(storage: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): VoiceGender {
  try {
    const raw = storage?.getItem(VOICE_STORAGE_KEY);
    return isVoiceGender(raw) ? raw : DEFAULT_VOICE;
  } catch {
    return DEFAULT_VOICE;
  }
}

export function saveVoicePreference(
  gender: VoiceGender,
  storage: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage,
): VoiceGender {
  const next = isVoiceGender(gender) ? gender : DEFAULT_VOICE;
  try {
    storage?.setItem(VOICE_STORAGE_KEY, next);
  } catch {
    /* private mode */
  }
  return next;
}

export function detectVoiceGender(voice: SpeechVoiceLike): VoiceGender | null {
  const haystack = `${voice.name} ${voice.voiceURI ?? ''} ${voice.lang}`;
  const female = FEMALE_HINT.test(haystack);
  const male = MALE_HINT.test(haystack);
  if (female && !male) return 'female';
  if (male && !female) return 'male';
  return null;
}

function langBase(langTag: string): string {
  return (langTag.split('-')[0] ?? langTag).toLowerCase();
}

function voiceKey(voice: SpeechVoiceLike): string {
  return voice.voiceURI || `${voice.name}|${voice.lang}`;
}

const pinnedByLangGender = new Map<string, string>();

export function resetPinnedVoices(): void {
  pinnedByLangGender.clear();
}

export function pickSpeechVoice(
  voices: readonly SpeechVoiceLike[],
  langTag: string,
  gender: VoiceGender,
): SpeechVoiceLike | null {
  const base = langBase(langTag);
  // Never hand back a voice of the opposite gender: if the device only has
  // a masculine voice and female is selected, returning it is exactly the
  // "one letter in a masculine voice" surprise. Unknown-gender voices are
  // allowed; opposite-gender voices are not, so the caller falls back to
  // the recorded pack in the selected gender instead.
  const matching = voices.filter((voice) =>
    voice.lang?.toLowerCase().startsWith(base)
    && detectVoiceGender(voice) !== (gender === 'female' ? 'male' : 'female'));
  if (!matching.length) return null;

  const pinKey = `${base}|${gender}`;
  const pinnedId = pinnedByLangGender.get(pinKey);
  if (pinnedId) {
    const pinned = matching.find((voice) => voiceKey(voice) === pinnedId);
    if (pinned) return pinned;
  }

  const ranked = [...matching].sort((a, b) => scoreVoice(b, langTag, gender) - scoreVoice(a, langTag, gender));
  const chosen = ranked[0] ?? null;
  if (chosen) pinnedByLangGender.set(pinKey, voiceKey(chosen));
  return chosen;
}

function scoreVoice(voice: SpeechVoiceLike, langTag: string, gender: VoiceGender): number {
  const detected = detectVoiceGender(voice);
  let score = 0;
  if (detected === gender) score += 80;
  else if (detected === null) score += 20;
  else score -= 40;
  if (voice.lang?.toLowerCase() === langTag.toLowerCase()) score += 12;
  if (voice.localService) score += 8;
  if (voice.default) score += 2;
  return score;
}

/** v36 recorded packs: one pinned voice per language+gender, letters+words. */
export function recordedClipsMatchGender(_gender: VoiceGender): boolean {
  return true;
}

/** Shared policy for Listen, letter taps, hints, word completion and sound test. */
export function speechEngineFor(options: {
  voices: readonly SpeechVoiceLike[];
  langTag: string;
  gender: VoiceGender;
  hasRecorded: boolean;
}): 'tts' | 'clips' | 'tts-fallback' {
  const pinned = pickSpeechVoice(options.voices, options.langTag, options.gender);
  if (pinned) return 'tts';
  if (options.hasRecorded && recordedClipsMatchGender(options.gender)) return 'clips';
  if (options.hasRecorded && options.voices.every((voice) => !voice.lang?.toLowerCase().startsWith(langBase(options.langTag)))) {
    return 'clips';
  }
  return 'tts-fallback';
}

export const listenEngineFor = speechEngineFor;
