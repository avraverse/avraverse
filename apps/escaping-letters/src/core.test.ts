import { test, expect } from 'vitest';
import { createLevel, createPackLevel, packFor, canEscape, tap, hint, score, SOUNDS, spokenLetter, spelledWord, letterName, type LevelState } from './core';

test('one tile per letter, arrow tile only', () => {
  const l = createLevel('GATO', 3);
  const tiles = l.pieces.flatMap(p => p.path);
  expect(new Set(tiles.map(c => c.join(','))).size).toBe(tiles.length);
  expect(tiles.length).toBe(l.word.length);
  expect(tiles.length / (l.cols * l.rows)).toBeLessThanOrEqual(0.75);
  for (const p of l.pieces) {
    expect(p.path.length).toBe(1);
    expect(p.head).toEqual(p.path[p.path.length - 1]);
    for (let i = 1; i < p.path.length; i++) {
      const a = p.path[i] as [number, number], b = p.path[i - 1] as [number, number];
      expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBe(1);
    }
  }
});

test('word-order solution always exists', () => {
  for (const word of ['SOL', 'LUNA', 'PERRO', 'ZAPATO', 'GAVIOTA', 'GIRAFFE']) {
    for (let seed = 1; seed <= 20; seed++) {
      let state = createLevel(word, seed);
      for (const piece of [...state.pieces].sort((a, b) => a.order - b.order)) {
        const r = tap(state, piece.id);
        expect(r.ok, `${word} seed ${seed} letter ${piece.letter}: ${r.reason}`).toBe(true);
        state = r.state;
      }
      expect(state.done).toBe(true);
      expect(state.pieces.length).toBe(0);
    }
  }
});

test('blocked lane cannot escape', () => {
  const s: LevelState = {
    cols: 6, rows: 6, next: 0, word: 'SO', words: [{word:'SO',picture:'⭐',start:0}], total: 2, hints: 0, mistakes: 0, done: false, picture: '⭐',
    pieces: [
      { id: 'a', letter: 'S', order: 0, wordIndex: 0, dir: 'right', head: [2, 1], animal: '🦊', path: [[0,0],[1,0],[1,1],[2,1]] },
      { id: 'b', letter: 'O', order: 1, wordIndex: 0, dir: 'up', head: [3, 3], animal: '🐰', path: [[4,1],[4,2],[3,2],[3,3]] },
    ],
  };
  expect(canEscape(s, 'a')).toBe(false);
  expect(tap(s, 'a').reason).toBe('blocked');
});

test('wrong letter first: gentle, no hearts or timer', () => {
  const l = createLevel('SOL', 2);
  const later = l.pieces.find(p => p.order > 0) as NonNullable<typeof l.pieces[number]>;
  const r = tap(l, later.id);
  expect(r.ok).toBe(false);
  expect(r.reason).toBe('wrong-letter');
  expect((r.state as unknown as Record<string, unknown>).hearts).toBeUndefined();
  expect(r.state.pieces.length).toBe(l.pieces.length);
});

test('hint ladder lane sound outline', () => {
  const l = createLevel('SOL', 1);
  expect(hint(l, 0).kind).toBe('lane');
  expect(hint(l, 1).kind).toBe('sound');
  expect(hint(l, 2).kind).toBe('outline');
  expect(hint(l, 0).letter).toBe('S');
});

test('private stars score', () => {
  expect(score({ hints: 0, mistakes: 0 })).toBe(3);
  expect(score({ hints: 2, mistakes: 1 })).toBe(1);
});

test('every letter has a full spoken phrase, L is ele repeated', () => {
  for (const letter of 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ') {
    expect(SOUNDS[letter]).toBeTruthy();
    const phrase = spokenLetter(letter);
    expect(phrase).toContain(SOUNDS[letter] as string);
    expect(phrase.length).toBeGreaterThan((SOUNDS[letter] as string).length + 8);
  }
  expect(spokenLetter('L')).toBe('¡ele! La letra ele.');
  expect(spelledWord('LIBRO')).toEqual(['ele', 'i', 'be', 'erre', 'o']);
});

test('spoken letter names follow the language, FOX in English', () => {
  expect(spelledWord('FOX', 'en')).toEqual(['ef', 'oh', 'ex']);
  expect(spelledWord('FOX', 'es')).toEqual(['efe', 'o', 'equis']);
  expect(spokenLetter('F', 'en')).toBe('ef! The letter ef.');
  expect(letterName('L', 'en')).toBe('el');
  for (const lang of ['es','en','it','fr','de','pt'])
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
      expect(letterName(letter, lang)).toBeTruthy();
});

test('pack: multiple words fill the board, global order solution exists', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const pack = packFor(seed);
    expect(pack.length).toBeGreaterThanOrEqual(4);
    let state = createPackLevel(pack, seed);
    const tiles = state.pieces.flatMap(p => p.path);
    expect(tiles.length / (state.cols * state.rows)).toBeGreaterThanOrEqual(0.85);
    // No empty holes in the board interior: empties belong on the edge.
    const occupied = new Set(tiles.map(c => c.join(',')));
    let interiorEmpty = 0;
    for (let y = 1; y < state.rows - 1; y++)
      for (let x = 1; x < state.cols - 1; x++)
        if (!occupied.has(`${x},${y}`)) interiorEmpty++;
    expect(interiorEmpty).toBeLessThanOrEqual(1);
    expect(new Set(tiles.map(c => c.join(','))).size).toBe(tiles.length);
    for (const piece of [...state.pieces].sort((a,b)=>a.order-b.order)) {
      const r = tap(state, piece.id);
      expect(r.ok, `seed ${seed} ${piece.letter}: ${r.reason}`).toBe(true);
      state = r.state;
    }
    expect(state.done).toBe(true);
  }
});
