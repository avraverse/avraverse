import { afterEach, expect, test } from 'vitest';
import {
  DEFAULT_VOICE,
  detectVoiceGender,
  listenEngineFor,
  speechEngineFor,
  loadVoicePreference,
  pickSpeechVoice,
  recordedClipsMatchGender,
  resetPinnedVoices,
  saveVoicePreference,
  type SpeechVoiceLike,
} from './voice';

afterEach(() => {
  resetPinnedVoices();
});

const voices: SpeechVoiceLike[] = [
  { name: 'Google español mujer', lang: 'es-ES', localService: true, voiceURI: 'es-female' },
  { name: 'Google español hombre', lang: 'es-ES', localService: true, voiceURI: 'es-male' },
  { name: 'Google US English', lang: 'en-US', localService: true, voiceURI: 'en-default' },
];

test('voice preference defaults to female and persists male', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  };
  expect(loadVoicePreference(storage)).toBe(DEFAULT_VOICE);
  expect(saveVoicePreference('male', storage)).toBe('male');
  expect(loadVoicePreference(storage)).toBe('male');
});

test('detects female and male voices from names used on Android, Chrome, Safari and Edge', () => {
  expect(detectVoiceGender({ name: 'Microsoft Helena', lang: 'es-ES' })).toBe('female');
  expect(detectVoiceGender({ name: 'Microsoft Pablo', lang: 'es-ES' })).toBe('male');
  expect(detectVoiceGender({ name: 'Monica', lang: 'es-ES' })).toBe('female');
  expect(detectVoiceGender({ name: 'Jorge', lang: 'es-ES' })).toBe('male');
  expect(detectVoiceGender({ name: 'es-es-x-eea-local', lang: 'es-ES', voiceURI: 'es-es-x-eea-local' })).toBe('female');
  expect(detectVoiceGender({ name: 'es-es-x-eed-local', lang: 'es-ES', voiceURI: 'es-es-x-eed-local' })).toBe('male');
});

test('pins one language+gender voice for the whole Listen sequence', () => {
  const female = pickSpeechVoice(voices, 'es-ES', 'female');
  const male = pickSpeechVoice(voices, 'es-ES', 'male');
  expect(female?.voiceURI).toBe('es-female');
  expect(male?.voiceURI).toBe('es-male');
  expect(pickSpeechVoice(voices, 'es-ES', 'female')?.voiceURI).toBe('es-female');
  expect(pickSpeechVoice([...voices].reverse(), 'es-ES', 'female')?.voiceURI).toBe('es-female');
});

test('recorded packs are one pinned voice per gender, so clips match the selected gender', () => {
  expect(recordedClipsMatchGender('female')).toBe(true);
  expect(recordedClipsMatchGender('male')).toBe(true);
  expect(listenEngineFor({ voices, langTag: 'es-ES', gender: 'female', hasRecorded: true })).toBe('tts');
  expect(listenEngineFor({ voices: [], langTag: 'es-ES', gender: 'male', hasRecorded: true })).toBe('clips');
});

test('letter taps, hints and word completion use the same TTS voice policy as Listen', () => {
  expect(speechEngineFor({ voices, langTag: 'es-ES', gender: 'female', hasRecorded: true })).toBe('tts');
  expect(speechEngineFor({ voices, langTag: 'es-ES', gender: 'male', hasRecorded: true })).toBe('tts');
  expect(speechEngineFor({ voices: [], langTag: 'es-ES', gender: 'female', hasRecorded: true })).toBe('clips');
  expect(pickSpeechVoice(voices, 'es-ES', 'female')?.voiceURI).toBe('es-female');
  expect(pickSpeechVoice(voices, 'es-ES', 'male')?.voiceURI).toBe('es-male');
});

test('never returns an opposite-gender device voice; recorded pack in the selected gender wins instead', () => {
  const maleOnly: SpeechVoiceLike[] = [
    { name: 'Google español hombre', lang: 'es-ES', localService: true, voiceURI: 'es-male' },
  ];
  expect(pickSpeechVoice(maleOnly, 'es-ES', 'female')).toBeNull();
  expect(speechEngineFor({ voices: maleOnly, langTag: 'es-ES', gender: 'female', hasRecorded: true })).toBe('clips');
  const femaleOnly: SpeechVoiceLike[] = [
    { name: 'Google español mujer', lang: 'es-ES', localService: true, voiceURI: 'es-female' },
  ];
  expect(pickSpeechVoice(femaleOnly, 'es-ES', 'male')).toBeNull();
  expect(speechEngineFor({ voices: femaleOnly, langTag: 'es-ES', gender: 'male', hasRecorded: true })).toBe('clips');
});
