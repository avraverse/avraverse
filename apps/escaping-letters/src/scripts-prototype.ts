// Korean Hangul syllable + Japanese hiragana prototype (Fabio 2026-12-30).
// Honest units: Hangul tiles are whole syllable blocks, hiragana tiles are
// one kana = one mora. Kanji is never a spelling tile (furigana reveal).
export interface ScriptWord {
  lang: 'ko' | 'ja';
  word: string;
  units: string[]; // tiles/slots/audio keys iterate units, not chars
  picture: string;
  prompt: string; // spoken whole word (recorded clip key = word)
}

export const KO_WORDS: ScriptWord[] = [
  { lang: 'ko', word: '사과', units: ['사', '과'], picture: '🍎', prompt: '사과' },
  { lang: 'ko', word: '고양이', units: ['고', '양', '이'], picture: '🐱', prompt: '고양이' },
  { lang: 'ko', word: '학교', units: ['학', '교'], picture: '🏫', prompt: '학교' },
  { lang: 'ko', word: '바다', units: ['바', '다'], picture: '🌊', prompt: '바다' },
  { lang: 'ko', word: '별', units: ['별'], picture: '⭐', prompt: '별' },
  { lang: 'ko', word: '태양', units: ['태', '양'], picture: '☀️', prompt: '태양' },
];

export const JA_WORDS: ScriptWord[] = [
  { lang: 'ja', word: 'ねこ', units: ['ね', 'こ'], picture: '🐱', prompt: 'ねこ' },
  { lang: 'ja', word: 'さくら', units: ['さ', 'く', 'ら'], picture: '🌸', prompt: 'さくら' },
  { lang: 'ja', word: 'うみ', units: ['う', 'み'], picture: '🌊', prompt: 'うみ' },
  { lang: 'ja', word: 'ほし', units: ['ほ', 'し'], picture: '⭐', prompt: 'ほし' },
  { lang: 'ja', word: 'がっこう', units: ['が', 'っ', 'こ', 'う'], picture: '🏫', prompt: 'がっこう' },
  { lang: 'ja', word: 'りんご', units: ['り', 'ん', 'ご'], picture: '🍎', prompt: 'りんご' },
];

/** Audio plan counts: per unit + per word, female+male recorded clips. */
export function scriptAudioPlan(words: ScriptWord[]): { units: number; words: number; clips: number } {
  const units = new Set(words.flatMap((w) => w.units)).size;
  return { units, words: words.length, clips: (units + words.length) * 2 };
}

export function validateScriptWords(words: ScriptWord[]): string[] {
  const errors: string[] = [];
  for (const w of words) {
    if (w.units.join('') !== w.word) errors.push(`${w.word}: units do not join to word`);
    if (w.units.some((u) => [...u].length !== 1)) errors.push(`${w.word}: unit is not one block/kana`);
  }
  return errors;
}
