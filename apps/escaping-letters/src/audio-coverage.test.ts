import { expect, test } from 'vitest';
import de from './i18n/de.json';
import en from './i18n/en.json';
import es from './i18n/es.json';
import fr from './i18n/fr.json';
import it from './i18n/it.json';
import pt from './i18n/pt.json';
import { LETTER_NAMES } from './core';
import { loadLetterAudio, loadWordAudio } from './letter-audio';

const DICTS = { es, en, it, fr, de, pt } as const;

test('every word and letter has a recorded clip in every language and voice gender', async () => {
  for (const [lang, dict] of Object.entries(DICTS)) {
    for (const gender of ['female', 'male'] as const) {
      const letters = await loadLetterAudio(lang, gender);
      for (const letter of Object.keys(LETTER_NAMES[lang] ?? {})) {
        expect(letters[letter], `${lang}/${gender} letter ${letter}`).toBeTruthy();
      }
      const words = await loadWordAudio(lang, gender);
      for (const entry of dict.words) {
        const key = entry.word.toUpperCase();
        expect(words[key], `${lang}/${gender} word ${key}`).toBeTruthy();
      }
    }
  }
}, 30_000);
