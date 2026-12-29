// Letter display mode: capital print (default) or letra ligada, the Spanish
// school joined-cursive handwriting. In ligada mode the first letter of a
// word is capital cursive and the rest are lowercase cursive, like a child
// writes it in class. The choice persists on this device only.
export type LetterMode = 'print' | 'ligada';

export const LETTER_MODE_KEY = 'el-letter-mode';

export function loadLetterMode(
  storage: Pick<Storage, 'getItem'> | undefined =
    typeof localStorage !== 'undefined' ? localStorage : undefined,
): LetterMode {
  try {
    return storage?.getItem(LETTER_MODE_KEY) === 'ligada' ? 'ligada' : 'print';
  } catch {
    return 'print';
  }
}

export function saveLetterMode(
  mode: LetterMode,
  storage: Pick<Storage, 'setItem'> | undefined =
    typeof localStorage !== 'undefined' ? localStorage : undefined,
): LetterMode {
  try {
    storage?.setItem(LETTER_MODE_KEY, mode);
  } catch {
    // Private mode / full storage: the toggle still works for this session.
  }
  return mode;
}

export function toggleLetterMode(mode: LetterMode): LetterMode {
  return mode === 'ligada' ? 'print' : 'ligada';
}

/** Display form of one letter. `isFirst` = first letter of its word. */
export function displayLetter(letter: string, mode: LetterMode, isFirst: boolean): string {
  if (mode === 'print') return letter.toUpperCase();
  return isFirst ? letter.toUpperCase() : letter.toLowerCase();
}

/** Display form of a whole word: ligada = Capital first, rest lowercase. */
export function displayWord(word: string, mode: LetterMode): string {
  return [...word].map((c, i) => displayLetter(c, mode, i === 0)).join('');
}
