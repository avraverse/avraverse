import { test, expect } from 'vitest';
import { createLevel, createPackLevel, packFor, canEscape, tap, hint, score, SOUNDS, spokenLetter, spelledWord, letterName, neededLetter, validNextPieces, isSolvable, wordLetterBagsMatch, currentWord, completedWord, completedWordCount, blockedWordsFor, difficultyScore, WORD_CATEGORIES, categoryOf, wordsInCategory, packForCategory, levelPlan, levelBand, boardFor, SEAGULL_PICTURE, LEVEL_SNAPSHOT_VERSION, parseLevelSnapshot, type LevelState } from './core';
import es from './i18n/es.json';
import en from './i18n/en-US.json';
import it from './i18n/it.json';
import fr from './i18n/fr.json';
import de from './i18n/de.json';
import pt from './i18n/pt.json';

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
  expect(hint(l, 0).revealWord).toBe(false);
  expect(hint(l, 1).revealWord).toBe(false);
  expect(hint(l, 2).revealWord).toBe(true);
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
  for (const n of [0, 1, 3, 6, 9, 12]) {
    const pack = packFor(n);
    expect(pack.length).toBeGreaterThanOrEqual(Math.min(3, levelPlan(n).wordCount));
    expect(pack.length).toBeGreaterThanOrEqual(levelPlan(n).wordCount - 1);
    let state = createPackLevel(pack, n + 1);
    const tiles = state.pieces.flatMap(p => p.path);
    expect(tiles.length).toBe(pack.reduce((sum, w) => sum + w.word.length, 0));
    expect(tiles.length).toBeLessThanOrEqual(state.cols * state.rows);
    expect(new Set(tiles.map(c => c.join(','))).size).toBe(tiles.length);
    for (const piece of [...state.pieces].sort((a,b)=>a.order-b.order)) {
      const r = tap(state, piece.id);
      expect(r.ok, `level ${n + 1} ${piece.letter}: ${r.reason}`).toBe(true);
      state = r.state;
    }
    expect(state.done).toBe(true);
    expect(isSolvable(createPackLevel(pack, n + 1))).toBe(true);
  }
});

test('level 1 words stay out of the next 10 levels', () => {
  for (const dict of [es, en, it, fr, de, pt]) {
    const history: Record<string, string[]> = {};
    const packs: string[][] = [];
    for (let n = 0; n <= 10; n++) {
      const pack = packFor(n, dict.words, blockedWordsFor(n, history));
      expect(pack.length, `${dict.name} level ${n + 1}`).toBeGreaterThanOrEqual(3);
      history[String(n)] = pack.map(p => p.word);
      packs.push(history[String(n)] as string[]);
    }
    const first = new Set(packs[0]);
    for (let n = 1; n <= 10; n++) {
      for (const word of packs[n] as string[]) {
        expect(first.has(word), `${dict.name} repeated ${word} on level ${n + 1}`).toBe(false);
      }
    }
  }
});

test('higher levels are harder than level 1 and stay solvable', () => {
  const first = packFor(0, es.words);
  const later = packFor(9, es.words);
  const firstLetters = first.reduce((n, w) => n + w.word.length, 0);
  const laterLetters = later.reduce((n, w) => n + w.word.length, 0);
  expect(later.length).toBeGreaterThan(first.length);
  expect(laterLetters).toBeGreaterThan(firstLetters);
  expect(difficultyScore(later)).toBeGreaterThan(difficultyScore(first));
  const history: Record<string, string[]> = {};
  const scores: number[] = [];
  for (let n = 0; n <= 12; n++) {
    const pack = packFor(n, es.words, blockedWordsFor(n, history));
    history[String(n)] = pack.map(p => p.word);
    scores.push(difficultyScore(pack));
  }
  expect(scores[9] ?? 0).toBeGreaterThan(scores[0] ?? 0);
  expect(scores[12] ?? 0).toBeGreaterThan(scores[0] ?? 0);
  expect(boardFor(laterLetters).cols * boardFor(laterLetters).rows)
    .toBeGreaterThan(boardFor(firstLetters).cols * boardFor(firstLetters).rows);
  for (const pack of [first, later, packFor(4, es.words), packFor(14, es.words)]) {
    const state = createPackLevel(pack, pack.length + 3);
    expect(isSolvable(state)).toBe(true);
  }
});

test('gaviota and sister words use the seagull picture', () => {
  const expected: Record<string, string> = { es: 'gaviota', en: 'seagull', it: 'gabbiano', fr: 'mouette', de: 'moewe', pt: 'gaivota' };
  for (const [lang, dict] of Object.entries({ es, en, it, fr, de, pt })) {
    const hit = dict.words.find(w => w.word === expected[lang]);
    expect(hit?.emoji, lang).toBe(SEAGULL_PICTURE);
  }
});

test('any matching letter with a clear lane can escape, including a tile from another word', () => {
  let foundSwap = false;
  for (let seed = 1; seed <= 40 && !foundSwap; seed++) {
    const pack = packFor(seed);
    let state = createPackLevel(pack, seed);
    expect(isSolvable(state)).toBe(true);
    while (!state.done) {
      const need = neededLetter(state);
      const options = validNextPieces(state);
      expect(options.length).toBeGreaterThan(0);
      const currentIndex = state.words.findIndex(w => w.start === currentWord(state).start);
      const otherWord = options.find(p => p.wordIndex !== currentIndex);
      const pick = otherWord ?? options[0];
      if (otherWord) {
        const before = currentWord(state);
        const r = tap(state, otherWord.id);
        expect(r.ok, `seed ${seed} tap ${need} from another word: ${r.reason}`).toBe(true);
        expect(r.state.pieces.some(p => p.id === otherWord.id)).toBe(false);
        expect(wordLetterBagsMatch(r.state)).toBe(true);
        expect(isSolvable(r.state) || r.state.done).toBe(true);
        // Remaining words still own a full set of their letters.
        for (const w of r.state.words) {
          const remainingLetters = [...w.word].filter((_, i) => w.start + i >= r.state.next);
          const owned = r.state.pieces.filter(p => p.wordIndex === r.state.words.indexOf(w)).map(p => p.letter).sort().join('');
          expect(owned).toBe([...remainingLetters].sort().join(''));
        }
        expect(currentWord(r.state).word === before.word || r.state.next >= before.start + before.word.length).toBe(true);
        foundSwap = true;
        state = r.state;
        break;
      }
      const r = tap(state, (pick as NonNullable<typeof pick>).id);
      expect(r.ok).toBe(true);
      state = r.state;
    }
  }
  expect(foundSwap).toBe(true);
});

test('duplicate letters inside one word are interchangeable when the lane is clear', () => {
  const s: LevelState = {
    cols: 6, rows: 5, next: 1, word: 'PERRO', words: [{ word: 'PERRO', picture: '🐶', start: 0 }], total: 5,
    hints: 0, mistakes: 0, done: false, picture: '🐶',
    pieces: [
      { id: 'e', letter: 'E', order: 1, wordIndex: 0, dir: 'right', head: [0, 0], animal: '🦊', path: [[0, 0]] },
      { id: 'r1', letter: 'R', order: 2, wordIndex: 0, dir: 'right', head: [5, 1], animal: '🐰', path: [[5, 1]] },
      { id: 'r2', letter: 'R', order: 3, wordIndex: 0, dir: 'down', head: [4, 4], animal: '🐢', path: [[4, 4]] },
      { id: 'o', letter: 'O', order: 4, wordIndex: 0, dir: 'left', head: [0, 4], animal: '🦉', path: [[0, 4]] },
    ],
  };
  expect(neededLetter(s)).toBe('E');
  const afterE = tap(s, 'e');
  expect(afterE.ok).toBe(true);
  expect(neededLetter(afterE.state)).toBe('R');
  const laterR = tap(afterE.state, 'r2');
  expect(laterR.ok).toBe(true);
  expect(laterR.state.pieces.map(p => p.id).sort()).toEqual(['o', 'r1']);
  expect(wordLetterBagsMatch(laterR.state)).toBe(true);
});

test('completedWord is set only when the last letter of a word escapes', () => {
  let state = createLevel('SOL', 4);
  const first = state.pieces.find(p => p.order === 0) as NonNullable<(typeof state.pieces)[number]>;
  const afterFirst = tap(state, first.id);
  expect(afterFirst.ok).toBe(true);
  expect(completedWord(state, afterFirst.state)).toBeNull();
  state = afterFirst.state;
  while (state.next < 2) {
    const next = validNextPieces(state)[0] as NonNullable<(typeof state.pieces)[number]>;
    const step = tap(state, next.id);
    expect(step.ok).toBe(true);
    if (step.state.next < 3) expect(completedWord(state, step.state)).toBeNull();
    state = step.state;
  }
  const last = validNextPieces(state)[0] as NonNullable<(typeof state.pieces)[number]>;
  const done = tap(state, last.id);
  expect(done.ok).toBe(true);
  expect(completedWord(state, done.state)?.word).toBe('SOL');
  expect(done.state.done).toBe(true);
});

test('picking another word tile swaps colours and never leaves a word short', () => {
  const s: LevelState = {
    cols: 6, rows: 5, next: 1, word: 'SOL', words: [
      { word: 'SOL', picture: '☀️', start: 0 },
      { word: 'OSO', picture: '🐻', start: 3 },
    ], total: 6, hints: 0, mistakes: 0, done: false, picture: '☀️',
    pieces: [
      { id: 'sol-o', letter: 'O', order: 1, wordIndex: 0, dir: 'right', head: [0, 1], animal: '🦊', path: [[0, 1]] },
      { id: 'sol-l', letter: 'L', order: 2, wordIndex: 0, dir: 'down', head: [2, 0], animal: '🐰', path: [[2, 0]] },
      { id: 'oso-o1', letter: 'O', order: 3, wordIndex: 1, dir: 'left', head: [5, 2], animal: '🐢', path: [[5, 2]] },
      { id: 'oso-s', letter: 'S', order: 4, wordIndex: 1, dir: 'up', head: [3, 4], animal: '🦉', path: [[3, 4]] },
      { id: 'oso-o2', letter: 'O', order: 5, wordIndex: 1, dir: 'up', head: [1, 4], animal: '🐼', path: [[1, 4]] },
    ],
  };
  expect(neededLetter(s)).toBe('O');
  const r = tap(s, 'oso-o1');
  expect(r.ok).toBe(true);
  expect(r.state.pieces.find(p => p.id === 'oso-o1')).toBeUndefined();
  const swapped = r.state.pieces.find(p => p.id === 'sol-o');
  expect(swapped?.wordIndex).toBe(1);
  expect(r.state.pieces.filter(p => p.wordIndex === 0).map(p => p.letter)).toEqual(['L']);
  expect(r.state.pieces.filter(p => p.wordIndex === 1).map(p => p.letter).sort().join('')).toBe('OOS');
  expect(wordLetterBagsMatch(r.state)).toBe(true);
});

test('level snapshot restores mid-level progress and ignores old or corrupt data', () => {
  let state = createPackLevel(packFor(0, es.words), 1);
  const first = validNextPieces(state)[0] as NonNullable<(typeof state.pieces)[number]>;
  const after = tap(state, first.id);
  expect(after.ok).toBe(true);
  state = { ...after.state, hints: 1, mistakes: 2 };
  const snap = {
    v: LEVEL_SNAPSHOT_VERSION, n: 0, lang: 'es', state,
    wordHintCount: 1, revealedWord: false, hintPiece: first.id, streak: 3,
  };
  const restored = parseLevelSnapshot(snap, 0, 'es');
  expect(restored?.state.next).toBe(1);
  expect(restored?.state.pieces.map(p => p.id).sort()).toEqual(state.pieces.map(p => p.id).sort());
  expect(restored?.state.words.map(w => w.word)).toEqual(state.words.map(w => w.word));
  expect(restored?.state.hints).toBe(1);
  expect(restored?.state.mistakes).toBe(2);
  expect(restored?.streak).toBe(3);
  expect(parseLevelSnapshot({ ...snap, v: 0 }, 0, 'es')).toBeNull();
  expect(parseLevelSnapshot({ ...snap, n: 4 }, 0, 'es')).toBeNull();
  expect(parseLevelSnapshot({ ...snap, lang: 'en' }, 0, 'es')).toBeNull();
  expect(parseLevelSnapshot({ ...snap, state: { ...state, done: true } }, 0, 'es')).toBeNull();
  expect(parseLevelSnapshot({ hello: 'nope' }, 0, 'es')).toBeNull();
  expect(parseLevelSnapshot(null, 0, 'es')).toBeNull();
});

test('footer invite and all-links texts are localized in every language', () => {
  expect(es.ui.footerInvite).toContain('Preguntas');
  expect(es.ui.allLinks).toBe('Todos los enlaces');
  expect(en.ui.allLinks).toBe('All links');
  expect(es.ui.footerInvite).not.toBe(en.ui.footerInvite);
});

test('welcome and settings texts exist in every language', () => {
  const keys = ['welcomeTitle', 'welcomeHint', 'play', 'shuffle', 'settings', 'save', 'close', 'profile', 'nick', 'animal', 'lang', 'voice', 'voiceFemale', 'voiceMale', 'home', 'footerInvite', 'allLinks', 'social'];
  for (const dict of [es, en, it, fr, de, pt]) {
    for (const key of keys) {
      expect(dict.ui[key as keyof typeof dict.ui], `${dict.name} ${key}`).toBeTruthy();
    }
  }
});

test('word categories cover every word in all six languages (v43 audit)', () => {
  for (const dict of [es, en, it, fr, de, pt]) {
    expect(dict.words.length).toBeGreaterThanOrEqual(112); // en rain already existed
    for (const entry of dict.words) expect(categoryOf(entry)).not.toBeNull();
    const counts = Object.fromEntries(WORD_CATEGORIES.filter(c => c.id !== 'all').map(c => [c.id, wordsInCategory(dict.words, c.id).length]));
    expect(counts.animals).toBeGreaterThanOrEqual(19);
    expect(counts.food).toBeGreaterThanOrEqual(11);
    expect(counts.nature).toBeGreaterThanOrEqual(8); // sun/moon/star moved to solar (v44)
    expect(counts.home).toBeGreaterThanOrEqual(13);
    expect(counts.transport).toBeGreaterThanOrEqual(4); // rocket moved to solar (v44)
    expect(counts.stories).toBeGreaterThanOrEqual(4); // planet/comet/hand adopted by topics (v44)
    expect(counts.body).toBeGreaterThanOrEqual(10);
    expect(counts.insects).toBeGreaterThanOrEqual(10);
    expect(counts.solar).toBeGreaterThanOrEqual(12);
    expect(counts.science).toBeGreaterThanOrEqual(10);
  }
});

test('themed boards never mix categories, any language, any level', () => {
  for (const dict of [es, en, it, fr, de, pt]) {
    for (const category of WORD_CATEGORIES) {
      for (let n = 0; n < 30; n++) {
        const pack = packForCategory(n, dict.words, category.id);
        expect(pack.length).toBeGreaterThanOrEqual(3);
        expect(new Set(pack.map(w => w.word)).size).toBe(pack.length);
        if (category.id !== 'all') {
          for (const item of pack) { const entry = dict.words.find(w => w.word.toUpperCase() === item.word); expect(entry && categoryOf(entry)).toBe(category.id); }
        }
      }
    }
  }
});


test('level bands progress to 100 and beyond, deterministic packs (v44)', () => {
  expect(levelBand(0).id).toBe('starter');
  expect(levelBand(18).id).toBe('builder'); // Fabio Nivel 19
  expect(levelBand(49).id).toBe('expert');
  expect(levelBand(99).id).toBe('master');
  expect(levelBand(150).id).toBe('mastery');
  for (const n of [0, 18, 49, 99, 150]) {
    const a = packFor(n, es.words);
    const b = packFor(n, es.words);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(3);
    expect(a.reduce((sum, w) => sum + w.word.length, 0)).toBeLessThanOrEqual(levelPlan(n).maxLetters); // v45 complex boards
  }
  expect(levelPlan(99).wordCount).toBeGreaterThan(levelPlan(0).wordCount);
});

test('word counter is completed/total, increments only on completion (v45)', () => {
  const pack = [
    { word: 'SOL', picture: 'x' }, { word: 'LUNA', picture: 'x' },
    { word: 'GATO', picture: 'x' }, { word: 'PEZ', picture: 'x' },
  ];
  let state = createPackLevel(pack, 21);
  expect(completedWordCount(state)).toBe(0); // first word started: 0/4
  state = { ...state, next: 3 };
  expect(completedWordCount(state)).toBe(1);
  state = { ...state, next: state.total - 1 }; // last word incomplete
  expect(completedWordCount(state)).toBe(3); // 3/4, never 4/4 early
  state = { ...state, next: state.total };
  expect(completedWordCount(state)).toBe(4);
  // A letter still flying to its slot does not complete the word yet.
  expect(completedWordCount(state, [state.total - 1])).toBe(3);
});
