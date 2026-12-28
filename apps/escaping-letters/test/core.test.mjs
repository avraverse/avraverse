import test from 'node:test';
import assert from 'node:assert';
import { createLevel, canEscape, tap, hint, score, bends, SOUNDS, spokenLetter, spelledWord, letterName } from '../js/core.js';

test('letters are short bending arrow paths, clear not crowded', () => {
  const l = createLevel('GATO', 3);
  const tiles = l.pieces.flatMap(p => p.path);
  assert.equal(new Set(tiles.map(c => c.join(','))).size, tiles.length, 'no overlapping tiles');
  assert.ok(tiles.length / (l.cols * l.rows) >= 0.35, 'board has room to read paths');
  assert.ok(tiles.length / (l.cols * l.rows) <= 0.75, 'board is not crowded');
  for (const p of l.pieces) {
    assert.equal(p.path.length, 4, 'short path: head + dotted body, no letter spam');
    assert.ok(bends(p.path) >= 1, 'path bends');
    assert.deepEqual(p.head, p.path[p.path.length - 1]);
    for (let i = 1; i < p.path.length; i++) {
      const d = Math.abs(p.path[i][0] - p.path[i-1][0]) + Math.abs(p.path[i][1] - p.path[i-1][1]);
      assert.equal(d, 1, 'tiles are adjacent');
    }
  }
});

test('word-order solution always exists', () => {
  for (const word of ['SOL', 'LUNA', 'PERRO', 'ZAPATO', 'GAVIOTA', 'GIRAFFE']) {
    for (let seed = 1; seed <= 20; seed++) {
      let state = createLevel(word, seed);
      for (const piece of [...state.pieces].sort((a, b) => a.order - b.order)) {
        const r = tap(state, piece.id);
        assert.ok(r.ok, `${word} seed ${seed} letter ${piece.letter}: ${r.reason}`);
        state = r.state;
      }
      assert.equal(state.done, true);
      assert.equal(state.pieces.length, 0);
    }
  }
});

test('blocked lane cannot escape', () => {
  const s = {
    cols: 6, rows: 6, next: 0, word: 'SO', hints: 0, mistakes: 0,
    pieces: [
      { id: 'a', letter: 'S', order: 0, dir: 'right', path: [[0,0],[1,0],[1,1],[2,1]] },
      { id: 'b', letter: 'O', order: 1, dir: 'up', path: [[4,1],[4,2],[3,2],[3,3]] },
    ],
  };
  assert.equal(canEscape(s, 'a'), false);
  assert.equal(tap(s, 'a').reason, 'blocked');
});

test('wrong letter first: gentle, no hearts or timer', () => {
  const l = createLevel('SOL', 2);
  const later = l.pieces.find(p => p.order > 0);
  const r = tap(l, later.id);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'wrong-letter');
  assert.equal(r.state.hearts, undefined);
  assert.equal(r.state.pieces.length, l.pieces.length);
});

test('hint ladder lane sound outline', () => {
  const l = createLevel('SOL', 1);
  assert.equal(hint(l, 0).kind, 'lane');
  assert.equal(hint(l, 1).kind, 'sound');
  assert.equal(hint(l, 2).kind, 'outline');
  assert.equal(hint(l, 0).letter, 'S');
});

test('private stars score', () => {
  assert.equal(score({ hints: 0, mistakes: 0 }), 3);
  assert.equal(score({ hints: 2, mistakes: 1 }), 1);
});

test('every letter has a full spoken phrase, L is ele repeated', () => {
  for (const letter of 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ') {
    assert.ok(SOUNDS[letter], `name for ${letter}`);
    const phrase = spokenLetter(letter);
    assert.ok(phrase.includes(SOUNDS[letter]), phrase);
    assert.ok(phrase.length > SOUNDS[letter].length + 8, 'phrase, not lone short name: ' + phrase);
  }
  assert.equal(spokenLetter('L'), '¡ele! La letra ele.');
  assert.deepEqual(spelledWord('LIBRO'), ['ele', 'i', 'be', 'erre', 'o']);
});

test('spoken letter names follow the language, FOX in English', () => {
  assert.deepEqual(spelledWord('FOX', 'en'), ['ef', 'oh', 'ex']);
  assert.deepEqual(spelledWord('FOX', 'es'), ['efe', 'o', 'equis']);
  assert.equal(spokenLetter('F', 'en'), 'ef! The letter ef.');
  assert.equal(letterName('L', 'en'), 'el');
  for (const lang of ['es','en','it','fr','de','pt'])
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
      assert.ok(letterName(letter, lang), `${lang} ${letter}`);
});
