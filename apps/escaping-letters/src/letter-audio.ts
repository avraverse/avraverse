// Recorded clips for every app language and voice gender, one lazy chunk
// per language+gender so a phone only downloads what it uses. Every pack
// is one pinned voice for all letters and all words (v36), heard even with
// 0 device TTS voices (Fabio's phone), never a mixed-gender surprise.
import type { VoiceGender } from './voice';

export async function loadLetterAudio(
  lang: string,
  gender: VoiceGender = 'female',
): Promise<Record<string, string>> {
  if (gender === 'male') {
    switch (lang) {
      case 'en': return (await import('./audio/en-male')).LETTER_AUDIO;
      case 'it': return (await import('./audio/it-male')).LETTER_AUDIO;
      case 'fr': return (await import('./audio/fr-male')).LETTER_AUDIO;
      case 'de': return (await import('./audio/de-male')).LETTER_AUDIO;
      case 'pt': return (await import('./audio/pt-male')).LETTER_AUDIO;
      default: return (await import('./audio/es-male')).LETTER_AUDIO;
    }
  }
  switch (lang) {
    case 'en': return (await import('./audio/en')).LETTER_AUDIO;
    case 'it': return (await import('./audio/it')).LETTER_AUDIO;
    case 'fr': return (await import('./audio/fr')).LETTER_AUDIO;
    case 'de': return (await import('./audio/de')).LETTER_AUDIO;
    case 'pt': return (await import('./audio/pt')).LETTER_AUDIO;
    default: return (await import('./audio/es')).LETTER_AUDIO;
  }
}

export async function loadWordAudio(
  lang: string,
  gender: VoiceGender = 'female',
): Promise<Record<string, string>> {
  if (gender === 'male') {
    switch (lang) {
      case 'en': return (await import('./audio/words-en-male')).WORD_AUDIO;
      case 'it': return (await import('./audio/words-it-male')).WORD_AUDIO;
      case 'fr': return (await import('./audio/words-fr-male')).WORD_AUDIO;
      case 'de': return (await import('./audio/words-de-male')).WORD_AUDIO;
      case 'pt': return (await import('./audio/words-pt-male')).WORD_AUDIO;
      default: return (await import('./audio/words-es-male')).WORD_AUDIO;
    }
  }
  switch (lang) {
    case 'en': return (await import('./audio/words-en')).WORD_AUDIO;
    case 'it': return (await import('./audio/words-it')).WORD_AUDIO;
    case 'fr': return (await import('./audio/words-fr')).WORD_AUDIO;
    case 'de': return (await import('./audio/words-de')).WORD_AUDIO;
    case 'pt': return (await import('./audio/words-pt')).WORD_AUDIO;
    default: return (await import('./audio/words-es')).WORD_AUDIO;
  }
}
