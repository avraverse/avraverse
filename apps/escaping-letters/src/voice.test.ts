import { afterEach, expect, test } from 'vitest';
import {
  DEFAULT_VOICE,
  detectVoiceGender,
  listenEngineFor,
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

test('Listen uses TTS when a language voice exists, because recorded word and letter clips are not one gender', () => {
  expect(recordedClipsMatchGender('female')).toBe(false);
  expect(recordedClipsMatchGender('male')).toBe(false);
  expect(listenEngineFor({ voices, langTag: 'es-ES', gender: 'female', hasRecorded: true })).toBe('tts');
  expect(listenEngineFor({ voices: [], langTag: 'es-ES', gender: 'male', hasRecorded: true })).toBe('clips');
});
