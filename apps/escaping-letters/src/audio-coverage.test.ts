/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import de from './i18n/de.json';
import en from './i18n/en-US.json';
import es from './i18n/es.json';
import fr from './i18n/fr.json';
import it from './i18n/it.json';
import pt from './i18n/pt.json';
import { LETTER_NAMES } from './core';

const DICTS = { es, en, it, fr, de, pt } as const;

// Read pack files as text instead of importing ~10 MB of base64 audio:
// coverage is about keys existing, and importing every chunk made this
// test slow enough to risk CI timeouts.
function packKeys(file: string): Set<string> {
  const text = readFileSync(new URL(`./audio/${file}`, import.meta.url), 'utf8');
  return new Set([...text.matchAll(/^ {2}"([^"]+)": '/gm)].map((m) => m[1] as string));
}

test('every word and letter has a recorded clip in every language and voice gender', () => {
  for (const [lang, dict] of Object.entries(DICTS)) {
    for (const gender of ['female', 'male'] as const) {
      const suffix = gender === 'male' ? '-male' : '';
      const letters = packKeys(`${lang}${suffix}.ts`);
      for (const letter of Object.keys(LETTER_NAMES[lang] ?? {})) {
        expect(letters.has(letter), `${lang}/${gender} letter ${letter}`).toBe(true);
      }
      const words = packKeys(`words-${lang}${suffix}.ts`);
      for (const entry of dict.words) {
        const key = entry.word.toUpperCase();
        expect(words.has(key), `${lang}/${gender} word ${key}`).toBe(true);
      }
    }
  }
});
