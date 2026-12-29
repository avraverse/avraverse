import { describe, expect, test } from 'vitest';
import {
  displayLetter,
  displayWord,
  loadLetterMode,
  saveLetterMode,
  toggleLetterMode,
} from './letter-mode';

describe('letter mode (print / letra ligada)', () => {
  test('defaults to print and only ligada opts in', () => {
    expect(loadLetterMode({ getItem: () => null })).toBe('print');
    expect(loadLetterMode({ getItem: () => 'ligada' })).toBe('ligada');
    expect(loadLetterMode({ getItem: () => 'bogus' })).toBe('print');
    expect(loadLetterMode(undefined)).toBe('print');
  });

  test('persists the choice locally', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    saveLetterMode('ligada', storage);
    expect(loadLetterMode(storage)).toBe('ligada');
    saveLetterMode(toggleLetterMode('ligada'), storage);
    expect(loadLetterMode(storage)).toBe('print');
  });

  test('ligada word: capital first letter, rest lowercase', () => {
    expect(displayWord('PATO', 'ligada')).toBe('Pato');
    expect(displayWord('NIÑO', 'ligada')).toBe('Niño');
    expect(displayWord('PATO', 'print')).toBe('PATO');
  });

  test('tile letters follow their position in the word', () => {
    expect(displayLetter('P', 'ligada', true)).toBe('P');
    expect(displayLetter('A', 'ligada', false)).toBe('a');
    expect(displayLetter('Ñ', 'ligada', false)).toBe('ñ');
    expect(displayLetter('a', 'print', false)).toBe('A');
  });
});
