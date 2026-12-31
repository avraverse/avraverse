// Escaping Letters core: pure logic, no DOM.
// The arrows ARE the letters: each piece is a bending path of tiles that all
// show the same letter on the head (body tiles are dots in the UI). The head
// tile points the escape direction; tapping a
// piece slides the whole letter-path off the board when its lane is clear.
// Pieces must escape in word order, so spelling and order-thinking combine.
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Cell = [number, number];
export interface Piece { id: string; letter: string; order: number; wordIndex: number; path: Cell[]; dir: Dir; head: Cell; animal: string }
export interface PackWord { word: string; picture: string; start: number }
export interface LevelState { word: string; words: PackWord[]; total: number; cols: number; rows: number; pieces: Piece[]; next: number; hints: number; mistakes: number; done: boolean; picture: string }
export interface TapResult { ok: boolean; reason?: string; state: LevelState }
export type WordEntry = [string, string] | { word: string; emoji: string; category?: string; display?: string };
export const DIRS: Record<Dir, Cell> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS) as Dir[];
export const WORDS: WordEntry[] = [
  ['SOL','☀️'],['LUNA','🌙'],['GATO','🐱'],['PERRO','🐶'],['CASA','🏠'],['ARBOL','🌳'],['FLOR','🌸'],['MAR','🌊'],['PAN','🍞'],['LECHE','🥛'],
  ['OSO','🐻'],['PEZ','🐟'],['TREN','🚂'],['MESA','🪑'],['PATO','🦆'],['RANA','🐸'],['LEON','🦁'],['MANO','✋'],['NUBE','☁️'],['FRESA','🍓'],
  ['QUESO','🧀'],['HUEVO','🥚'],['BARCO','⛵'],['COCHE','🚗'],['PLAYA','🏖️'],['LIBRO','📚'],['TAZA','☕'],['BOTA','👢'],['ZORRO','🦊'],['GLOBO','🎈'],
  ['ZAPATO','👞'],['JIRAFA','🦒'],['GAVIOTA','svg:seagull'],['SILLA','🪑'],['TIGRE','🐯'],['MONO','🐵'],['PERA','🍐'],['UVA','🍇'],['LIMON','🍋'],['AGUA','💧'],
  ['FUEGO','🔥'],['AVION','✈️'],['RELOJ','⏰'],['PELOTA','⚽'],['LAPIZ','✏️'],['PAPEL','📄'],['ESTRELLA','⭐'],['TORTUGA','🐢'],['CABALLO','🐴'],['OVEJA','🐑'],
  ['RATON','🐭'],['MANZANA','🍎'],['HELADO','🍦'],['PIZZA','🍕'],['VACA','🐮'],['CONEJO','🐰'],['NARANJA','🍊'],['GALLETAS','🍪'],['MARIPOSA','🦋'],['PLATANO','🍌'],
];
export const WORD_COOLDOWN = 10;
export const SEAGULL_PICTURE = 'svg:seagull';
export const SOUNDS: Record<string, string> = {A:'a',B:'be',C:'ce',D:'de',E:'e',F:'efe',G:'ge',H:'hache',I:'i',J:'jota',K:'ka',L:'ele',M:'eme',N:'ene','Ñ':'eñe',O:'o',P:'pe',Q:'cu',R:'erre',S:'ese',T:'te',U:'u',V:'uve',W:'uve doble',X:'equis',Y:'ye',Z:'zeta'};
// Full spoken phrase per letter: a lone short name ('ele', 'a', 'i') is easy
// for Android TTS to clip or swallow, especially next to a pop sound. A
// repeated phrase at a slower rate is heard, and doubles as teaching.
// Letter names per language, written as TTS-friendly phonetics so the
// engine pronounces them in that language (FOX in English = ef, oh, ex,
// not efe, o, equis).
export const LETTER_NAMES: Record<string, Record<string, string>> = {
  es: SOUNDS,
  en: {A:'ay',B:'bee',C:'cee',D:'dee',E:'ee',F:'ef',G:'gee',H:'aitch',I:'eye',J:'jay',K:'kay',L:'el',M:'em',N:'en',O:'oh',P:'pee',Q:'cue',R:'ar',S:'ess',T:'tee',U:'you',V:'vee',W:'double you',X:'ex',Y:'why',Z:'zee'},
  it: {A:'a',B:'bi',C:'ci',D:'di',E:'e',F:'effe',G:'gi',H:'acca',I:'i',J:'i lunga',K:'cappa',L:'elle',M:'emme',N:'enne',O:'o',P:'pi',Q:'cu',R:'erre',S:'esse',T:'ti',U:'u',V:'vu',W:'doppia vu',X:'ics',Y:'ipsilon',Z:'zeta'},
  fr: {A:'a',B:'bé',C:'cé',D:'dé',E:'e',F:'effe',G:'gé',H:'ache',I:'i',J:'ji',K:'ka',L:'elle',M:'emme',N:'enne',O:'o',P:'pé',Q:'cu',R:'erre',S:'esse',T:'té',U:'u',V:'vé',W:'double vé',X:'ixe',Y:'i grec',Z:'zède'},
  de: {A:'a',B:'be',C:'ze',D:'de',E:'e',F:'ef',G:'ge',H:'ha',I:'i',J:'jot',K:'ka',L:'el',M:'em',N:'en',O:'o',P:'pe',Q:'ku',R:'er',S:'ess',T:'te',U:'u',V:'fau',W:'we',X:'ix',Y:'ypsilon',Z:'zett'},
  ko: {}, // prototype: tile unit itself is its name (no recorded clips)
  ja: {},
  pt: {A:'a',B:'bê',C:'cê',D:'dê',E:'e',F:'efe',G:'gê',H:'agá',I:'i',J:'jota',K:'cá',L:'ele',M:'eme',N:'ene',O:'o',P:'pê',Q:'quê',R:'erre',S:'esse',T:'tê',U:'u',V:'vê',W:'dáblio',X:'xis',Y:'ípsilon',Z:'zê'},
};
export function letterName(letter: string, lang = 'es'): string {
  if (lang === 'en-GB' && letter === 'Z') return 'zed';
  const key = lang.startsWith('en') ? 'en' : lang; // en-US/en-GB share English letter names
  return (LETTER_NAMES[key] || SOUNDS)[letter] || SOUNDS[letter] || letter.toLowerCase();
}
const LETTER_PHRASE: Record<string, (n: string) => string> = {
  es: n => `¡${n}! La letra ${n}.`,
  en: n => `${n}! The letter ${n}.`,
  it: n => `${n}! La lettera ${n}.`,
  fr: n => `${n} ! La lettre ${n}.`,
  de: n => `${n}! Der Buchstabe ${n}.`,
  pt: n => `${n}! A letra ${n}.`,
  ko: n => `${n}! ${n}.`,
  ja: n => `${n}! ${n}。`,
};
export function spokenLetter(letter: string, lang = 'es'): string {
  const key = lang.startsWith('en') ? 'en' : lang;
  return ((LETTER_PHRASE[key] ?? LETTER_PHRASE.es) as (n: string) => string)(letterName(letter, lang));
}
export function spelledWord(word: string, lang = 'es'): string[] {
  return [...word.toUpperCase()].map(c => letterName(c, lang));
}
const ANIMALS = ['🦊','🐰','🐢','🦉','🐼','🐸','🦁','🐨'];
const key = (x: number, y: number): string => `${x},${y}`;

function rng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function bends(path: Cell[]): number {
  let n = 0;
  for (let i = 2; i < path.length; i++) {
    const d1 = [(path[i-1] as Cell)[0]-(path[i-2] as Cell)[0], (path[i-1] as Cell)[1]-(path[i-2] as Cell)[1]];
    const d2 = [(path[i] as Cell)[0]-(path[i-1] as Cell)[0], (path[i] as Cell)[1]-(path[i-1] as Cell)[1]];
    if (d1[0] !== d2[0] || d1[1] !== d2[1]) n++;
  }
  return n;
}

function laneFree(path: Cell[], dir: Dir, cols: number, rows: number, occupied: Set<string>): boolean {
  const [dx, dy] = DIRS[dir];
  let [x, y] = path[path.length - 1] as Cell;
  const own = new Set(path.map(([cx, cy]) => key(cx, cy)));
  for (;;) {
    x += dx; y += dy;
    if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
    if (own.has(key(x, y)) || occupied.has(key(x, y))) return false;
  }
}

function allPaths(cols: number, rows: number, occupied: Set<string>, length: number, rand: () => number): { path: Cell[]; dir: Dir }[] {
  const out: { path: Cell[]; dir: Dir }[] = [];
  const walk = (path: Cell[]): void => {
    if (path.length === length) {
      if (length === 1) {
        for (const dir of DIR_NAMES)
          if (laneFree(path, dir, cols, rows, occupied)) out.push({ path: [...path], dir });
        return;
      }
      if (bends(path) < 1) return;
      const [hx, hy] = path[path.length - 1] as Cell;
      const [px, py] = path[path.length - 2] as Cell;
      const dir = DIR_NAMES.find(d => (DIRS[d] as Cell)[0] === hx - px && (DIRS[d] as Cell)[1] === hy - py) as Dir;
      if (laneFree(path, dir, cols, rows, occupied)) out.push({ path: [...path], dir });
      return;
    }
    const [cx, cy] = path[path.length - 1] as Cell;
    for (const d of DIR_NAMES) {
      const [dx, dy] = DIRS[d] as Cell;
      const n: Cell = [cx + dx, cy + dy];
      if (n[0] < 0 || n[1] < 0 || n[0] >= cols || n[1] >= rows) continue;
      if (occupied.has(key(n[0], n[1])) || path.some(([x, y]) => x === n[0] && y === n[1])) continue;
      path.push(n); walk(path); path.pop();
    }
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    if (!occupied.has(key(x, y))) walk([[x, y]]);
  // Prefer interior cells so the few cells left empty end up on the edge,
  // not as holes in the middle of the board (Fabio v18 screenshots).
  return out.map(c => {
    const [hx, hy] = c.path[c.path.length - 1] as Cell;
    const [dx, dy] = DIRS[c.dir];
    const lane = dx > 0 ? cols - 1 - hx : dx < 0 ? hx : dy > 0 ? rows - 1 - hy : hy;
    const edgeDist = Math.min(hx, cols - 1 - hx, hy, rows - 1 - hy);
    return { c, k: lane * 0.35 - edgeDist * 1.6 + rand() * 2.4 };
  }).sort((a, b) => a.k - b.k).map(o => o.c);
}

export function createLevel(word = 'SOL', seed = 1, picture?: string): LevelState {
  return createPackLevel([{ word, picture: picture || '⭐' }], seed);
}

// A level pack: several words share one filled board. Letters escape in
// global order (word 1, then word 2...), order badges keep it clear.
// One tile per letter, many words: 27-30 letters nearly fill a 6x5 board.
export function createPackLevel(entries: { word: string; picture: string }[], seed = 1): LevelState {
  const words: PackWord[] = [];
  let total = 0;
  for (const e of entries) { const w = e.word.toUpperCase(); words.push({ word: w, picture: e.picture, start: total }); total += w.length; }
  const word = (words[0] as PackWord).word;
  const { cols, rows } = boardFor(total);
  const length = 1; // ONE tile per letter: letter + arrow, no body tiles
  const letters: { letter: string; wordIndex: number }[] = [];
  words.forEach((w, wi) => { [...w.word].forEach(letter => { letters.push({ letter, wordIndex: wi }); }); });
  // Backtracking in reverse escape order: dense packed boards need search,
  // greedy placement paints itself into a corner. Lane must avoid pieces
  // placed already (= letters that escape later), guaranteeing solution.
  for (let attempt = 0; attempt < 120; attempt++) {
    const rand = rng(seed * 7919 + attempt * 104729 + total);
    const occupied = new Set<string>();
    const pieces = new Array<Piece>(total);
    let nodes = 0;
    const place = (i: number): boolean => {
      if (i < 0) return true;
      if (++nodes > 60000) return false;
      const candidates = allPaths(cols, rows, occupied, length, rand).slice(0, 90);
      for (const placed of candidates) {
        placed.path.forEach(([x, y]) => { occupied.add(key(x, y)); });
        pieces[i] = {
          id: `p${i}`, letter: (letters[i] as {letter:string}).letter, order: i,
          wordIndex: (letters[i] as {wordIndex:number}).wordIndex,
          path: placed.path, dir: placed.dir,
          head: placed.path[placed.path.length - 1] as Cell,
          animal: ANIMALS[i % ANIMALS.length] as string,
        };
        if (place(i - 1)) return true;
        placed.path.forEach(([x, y]) => { occupied.delete(key(x, y)); });
        if (nodes > 60000) return false;
      }
      return false;
    };
    if (place(total - 1)) {
      return {
        word, words, total, cols, rows, pieces, next: 0, hints: 0, mistakes: 0, done: false,
        picture: (words[0] as PackWord).picture,
      };
    }
  }
  throw new Error(`could not generate level for ${words.map(w=>w.word).join('+')}`);
}

export function canEscape(state: LevelState, id: string): boolean {
  const p = state.pieces.find(q => q.id === id);
  if (!p) return false;
  const occupied = new Set<string>();
  state.pieces.filter(q => q.id !== id).forEach(q => { q.path.forEach(([x, y]) => { occupied.add(key(x, y)); }); });
  return laneFree(p.path, p.dir, state.cols, state.rows, occupied);
}

export function currentWordIndex(state: LevelState): number {
  const i = state.words.findIndex(w => state.next >= w.start && state.next < w.start + w.word.length);
  return i >= 0 ? i : Math.max(0, state.words.length - 1);
}

export function neededLetter(state: LevelState): string {
  const w = currentWord(state);
  return (w.word[state.next - w.start] ?? w.word[0] ?? '') as string;
}

function remainingLetterCounts(state: LevelState): Map<number, Map<string, number>> {
  const counts = new Map<number, Map<string, number>>();
  state.words.forEach((w, wi) => {
    const bag = new Map<string, number>();
    for (let i = 0; i < w.word.length; i++) {
      if (w.start + i < state.next) continue;
      const letter = w.word[i] as string;
      bag.set(letter, (bag.get(letter) ?? 0) + 1);
    }
    counts.set(wi, bag);
  });
  return counts;
}

function pieceLetterCounts(pieces: Piece[]): Map<number, Map<string, number>> {
  const counts = new Map<number, Map<string, number>>();
  for (const p of pieces) {
    const bag = counts.get(p.wordIndex) ?? new Map<string, number>();
    bag.set(p.letter, (bag.get(p.letter) ?? 0) + 1);
    counts.set(p.wordIndex, bag);
  }
  return counts;
}

export function wordLetterBagsMatch(state: LevelState): boolean {
  const need = remainingLetterCounts(state);
  const have = pieceLetterCounts(state.pieces);
  for (const [wi, bag] of need) {
    const got = have.get(wi) ?? new Map<string, number>();
    for (const [letter, n] of bag) if ((got.get(letter) ?? 0) !== n) return false;
    for (const [letter, n] of got) if ((bag.get(letter) ?? 0) !== n) return false;
  }
  return true;
}

// Keep every word's remaining letters intact after a flexible pick: if the
// tapped tile belonged to another word, swap ownership with a leftover tile
// of the same letter from the current word.
function reassignOwnership(remaining: Piece[], escaped: Piece, currentIndex: number): Piece[] {
  if (escaped.wordIndex === currentIndex) return remaining;
  const donor = remaining.find(p => p.letter === escaped.letter && p.wordIndex === currentIndex);
  if (!donor) return remaining;
  return remaining.map(p => p.id === donor.id ? { ...p, wordIndex: escaped.wordIndex, order: escaped.order } : p);
}

function applyEscape(state: LevelState, piece: Piece): LevelState {
  const wi = currentWordIndex(state);
  const pieces = reassignOwnership(state.pieces.filter(q => q.id !== piece.id), piece, wi);
  const next = state.next + 1;
  const cur = [...state.words].reverse().find(w => next >= w.start && next < w.start + w.word.length)
    ?? state.words[state.words.length - 1];
  return {
    ...state, pieces, next, done: next >= state.total,
    word: (cur as PackWord).word, picture: (cur as PackWord).picture,
  };
}

function boardKey(state: LevelState): string {
  return `${state.next}|${state.pieces.map(p => p.id).sort().join(',')}`;
}

export function isSolvable(state: LevelState, memo = new Map<string, boolean>(), budget = { n: 0 }): boolean {
  if (state.done || state.next >= state.total) return true;
  const cached = memo.get(boardKey(state));
  if (cached !== undefined) return cached;
  if (++budget.n > 25000) return false;
  const need = neededLetter(state);
  const wi = currentWordIndex(state);
  const candidates = state.pieces
    .filter(p => p.letter === need && canEscape(state, p.id))
    .sort((a, b) => Number(b.wordIndex === wi) - Number(a.wordIndex === wi) || a.order - b.order);
  for (const p of candidates) {
    if (isSolvable(applyEscape(state, p), memo, budget)) {
      memo.set(boardKey(state), true);
      return true;
    }
  }
  memo.set(boardKey(state), false);
  return false;
}

export function canUsePiece(state: LevelState, id: string): boolean {
  const p = state.pieces.find(q => q.id === id);
  if (!p || state.done) return false;
  if (p.letter !== neededLetter(state)) return false;
  if (!canEscape(state, id)) return false;
  const nextState = applyEscape(state, p);
  return nextState.done || isSolvable(nextState);
}

export function validNextPieces(state: LevelState): Piece[] {
  return state.pieces.filter(p => canUsePiece(state, p.id));
}

export function tap(state: LevelState, id: string): TapResult {
  const p = state.pieces.find(q => q.id === id);
  if (!p) return { ok: false, reason: 'missing', state };
  if (p.letter !== neededLetter(state)) {
    return { ok: false, reason: 'wrong-letter', state: { ...state, mistakes: state.mistakes + 1 } };
  }
  if (!canEscape(state, id)) return { ok: false, reason: 'blocked', state };
  const nextState = applyEscape(state, p);
  if (!nextState.done && !isSolvable(nextState)) return { ok: false, reason: 'stuck', state };
  return { ok: true, state: nextState };
}

export function hint(state: LevelState, step = state.hints): { kind: string; pieceId?: string; letter: string; sound: string; dir?: Dir; message: string; revealWord: boolean } {
  const wi = currentWordIndex(state);
  const usable = validNextPieces(state);
  const target = usable.find(p => p.wordIndex === wi) ?? usable[0] ?? state.pieces.find(p => p.letter === neededLetter(state));
  const kinds = ['lane', 'sound', 'outline'];
  const kind = kinds[Math.min(step, 2)] as string;
  const letter = (target?.letter ?? neededLetter(state) ?? state.word[0]) as string;
  return {
    kind, pieceId: target?.id, letter,
    sound: SOUNDS[letter] ?? letter,
    dir: target?.dir,
    revealWord: step >= 2,
    message: kind === 'lane' ? 'Mira qué camino está libre'
      : kind === 'sound' ? 'Escucha el sonido' : 'Mira la forma de la letra',
  };
}

export function score(state: Pick<LevelState, 'hints' | 'mistakes'>): number {
  return Math.max(1, 3 - (state.hints >= 2 ? 1 : 0) - (state.mistakes >= 1 ? 1 : 0));
}

export function levelFor(n: number, words: WordEntry[] = WORDS): [string, string] {
  const w = words[n % words.length] as WordEntry;
  return Array.isArray(w) ? [w[0].toUpperCase(), w[1]] : [w.word.toUpperCase(), w.emoji];
}

export interface LevelPlan { wordCount: number; minLen: number; maxLen: number; maxLetters: number }

// n is 0-based: level 1 is gentle, later levels add words, length and letters.
export function levelPlan(n: number): LevelPlan {
  const level = Math.max(1, Math.floor(n) + 1);
  if (level <= 2) return { wordCount: 3, minLen: 3, maxLen: 4, maxLetters: 12 };
  if (level <= 4) return { wordCount: 4, minLen: 3, maxLen: 5, maxLetters: 16 };
  if (level <= 7) return { wordCount: 5, minLen: 3, maxLen: 6, maxLetters: 22 };
  if (level <= 10) return { wordCount: 6, minLen: 4, maxLen: 7, maxLetters: 26 };
  if (level <= 20) return { wordCount: 7, minLen: 4, maxLen: 8, maxLetters: 30 };
  if (level <= 35) return { wordCount: 7, minLen: 5, maxLen: 13, maxLetters: 32 }; // v45 complex/multiword from Thinker
  if (level <= 60) return { wordCount: 8, minLen: 4, maxLen: 13, maxLetters: 36 };
  if (level <= 100) return { wordCount: 8, minLen: 5, maxLen: 13, maxLetters: 36 };
  // Mastery loop past 100: no dead end, bands cycle with fresh seeds.
  const cycle = (level - 101) % 40;
  if (cycle < 20) return { wordCount: 8, minLen: 5, maxLen: 10, maxLetters: 32 };
  return { wordCount: 7, minLen: 6, maxLen: 12, maxLetters: 32 };
}

export interface LevelBand { id: string; from: number; to: number | null }
// Named progression bands (v44): gentle start, longer words, more words,
// then a mastery loop. Level numbers never dead-end.
export function levelBand(n: number): LevelBand {
  const level = Math.max(1, Math.floor(n) + 1);
  if (level <= 4) return { id: 'starter', from: 1, to: 4 };
  if (level <= 10) return { id: 'explorer', from: 5, to: 10 };
  if (level <= 20) return { id: 'builder', from: 11, to: 20 };
  if (level <= 35) return { id: 'thinker', from: 21, to: 35 };
  if (level <= 60) return { id: 'expert', from: 36, to: 60 };
  if (level <= 100) return { id: 'master', from: 61, to: 100 };
  return { id: 'mastery', from: 101, to: null };
}

export function boardFor(letterCount: number): { cols: number; rows: number } {
  const extra = 2; // v44: sparse boards fill/centre instead of floating in empty cells
  const need = letterCount + extra;
  let best = { cols: 7, rows: 6, extra: 99 };
  for (let cols = 4; cols <= 7; cols++) {
    for (let rows = 4; rows <= 6; rows++) {
      const cells = cols * rows;
      if (cells < need) continue;
      const leftover = cells - letterCount;
      if (leftover < best.extra || (leftover === best.extra && Math.abs(cols - rows) < Math.abs(best.cols - best.rows))) {
        best = { cols, rows, extra: leftover };
      }
    }
  }
  if (best.cols * best.rows < letterCount) return { cols: 7, rows: 6 };
  return { cols: best.cols, rows: best.rows };
}

export function blockedWordsFor(n: number, history: Record<string, string[]>): string[] {
  const blocked: string[] = [];
  for (let k = Math.max(0, n - WORD_COOLDOWN); k < n; k++) {
    for (const word of history[String(k)] ?? []) blocked.push(word.toUpperCase());
  }
  return blocked;
}

function shuffleEntries(entries: [string, string][], seed: number): [string, string][] {
  const rand = rng(seed);
  const out = [...entries];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i] as [string, string];
    out[i] = out[j] as [string, string];
    out[j] = tmp;
  }
  return out;
}

function fillPack(pool: [string, string][], wordCount: number, minLen: number, maxLen: number, maxLetters: number): { word: string; picture: string }[] {
  const pack: { word: string; picture: string }[] = [];
  let total = 0;
  for (const [word, picture] of pool) {
    if (pack.length >= wordCount) break;
    if (word.length < minLen || word.length > maxLen) continue;
    if (pack.some(p => p.word === word)) continue;
    const slotsLeft = wordCount - pack.length - 1;
    if (total + word.length + slotsLeft * 3 > maxLetters) continue;
    pack.push({ word, picture });
    total += word.length;
  }
  return pack;
}

export function packFor(n: number, words: WordEntry[] = WORDS, blocked: Iterable<string> = []): { word: string; picture: string }[] {
  const plan = levelPlan(n);
  const blockedSet = new Set([...blocked].map(w => w.toUpperCase()));
  const bank = words.map(w => levelFor(0, [w]));
  const open = shuffleEntries(bank.filter(([word]) => !blockedSet.has(word)), (n + 1) * 7919 + bank.length);
  const targetLen = plan.maxLetters / plan.wordCount;
  const ranked = [...open].sort((a, b) => Math.abs(a[0].length - targetLen) - Math.abs(b[0].length - targetLen));
  // v45: from Thinker (level 21) every board, in every category, carries
  // one complex word (9-12 letters, incl. multiword like AGUJERONEGRO)
  // when the pool has one -- complexity crosses all categories.
  if (n >= 20) {
    const complexPool = ranked.filter(([w]) => w.length >= 9 && w.length <= plan.maxLen);
    const complex = complexPool[n % Math.max(1, complexPool.length)];
    if (complex) {
      ranked.splice(ranked.indexOf(complex), 1);
      ranked.sort((a, b) => Math.abs(a[0].length - 6) - Math.abs(b[0].length - 6));
      ranked.unshift(complex);
    }
  }
  let pack = fillPack(ranked, plan.wordCount, plan.minLen, plan.maxLen, plan.maxLetters);
  if (pack.length < plan.wordCount) {
    pack = fillPack(ranked, plan.wordCount, 3, Math.max(plan.maxLen, 8), plan.maxLetters);
  }
  if (pack.length < plan.wordCount) pack = fillPack(ranked, plan.wordCount, 3, 12, Math.min(32, plan.maxLetters + 6));
  if (pack.length < plan.wordCount) {
    let total = pack.reduce((sum, item) => sum + item.word.length, 0);
    for (const [word, picture] of ranked) {
      if (pack.length >= plan.wordCount) break;
      if (pack.some(item => item.word === word)) continue;
      if (total + word.length > 32) continue;
      pack.push({ word, picture });
      total += word.length;
    }
  }
  if (pack.length < Math.min(3, plan.wordCount)) {
    const fallback = shuffleEntries(bank, (n + 1) * 104729);
    pack = fillPack(fallback, plan.wordCount, 3, 10, plan.maxLetters);
  }
  return pack;
}


// Word categories (v43): derived from each word's picture, so every
// language shares one honest mapping and no new audio is needed --
// every word already has female+male clips in all six languages.
// Counts per language (75 words each): animals 19-21, food 11-15,
// nature 11-13, home 13-16, transport 5-7, stories 6-9. Body (only
// "hand") and flowers (only "flower"/"garden") are too thin to stand
// alone, so they live inside stories/nature instead of faking a theme.
export type WordCategory = 'all' | 'animals' | 'food' | 'nature' | 'home' | 'transport' | 'stories' | 'body' | 'insects' | 'solar' | 'science';
export const WORD_CATEGORIES: { id: WordCategory; icon: string }[] = [
  { id: 'all', icon: '🌈' },
  { id: 'animals', icon: '🦊' },
  { id: 'food', icon: '🍓' },
  { id: 'nature', icon: '🌸' },
  { id: 'home', icon: '🏠' },
  { id: 'transport', icon: '🚂' },
  { id: 'stories', icon: '🏰' },
  { id: 'body', icon: '🦵' },
  { id: 'insects', icon: '🐜' },
  { id: 'solar', icon: '🪐' },
  { id: 'science', icon: '🔬' },
];
const CATEGORY_BY_PICTURE: Record<string, Exclude<WordCategory, 'all'>> = {};
for (const [category, pictures] of Object.entries({
  animals: ['🐱','🐶','🐻','🐟','🦆','🐸','🦁','🦊','🦒','🐯','🐵','🦋','🐢','🐴','🐑','🐭','🐮','🐰','🦓','🐷','🐦','svg:seagull'],
  food: ['🍞','🍓','🧀','🥚','🍐','🍇','🍋','🍎','🍦','🍕','🍊','🍪','🍌','🥛','🍯','🍑','🍅','🎂'],
  nature: ['☀️','🌙','🌸','☁️','🏖️','💧','🔥','⭐','🌳','🌷','🌱','⛰️','🌊','❄️','🌧️','🏞️','🪺'],
  home: ['🏠','🪑','📚','☕','👢','🎈','👞','👟','⏰','⚽','✏️','📄','👕','🪟','🏫','🥄','🪨','🪁','🎩'],
  transport: ['🚂','⛵','🚗','✈️','🚀','🚌','🚢'],
  stories: ['👸','🏴‍☠️','👑','💎','🏰','🪐','☄️','🌉','🛤️','✋'],
} as Record<string, string[]>)) {
  for (const picture of pictures) CATEGORY_BY_PICTURE[picture] = category as Exclude<WordCategory, 'all'>;
}
export function categoryOf(entry: WordEntry): Exclude<WordCategory, 'all'> | null {
  // Topic packs (v44) carry an explicit category; older words derive it
  // from their picture. Explicit wins so adopted words (hand -> body,
  // sun/moon -> solar) move cleanly.
  if (!Array.isArray(entry) && entry.category && isWordCategory(entry.category) && entry.category !== 'all') {
    return entry.category;
  }
  const picture = Array.isArray(entry) ? entry[1] : entry.emoji;
  return CATEGORY_BY_PICTURE[picture] ?? null;
}
export function wordsInCategory(words: WordEntry[], category: WordCategory): WordEntry[] {
  if (category === 'all') return words;
  return words.filter(entry => categoryOf(entry) === category);
}
export function isWordCategory(value: string | null | undefined): value is WordCategory {
  return WORD_CATEGORIES.some(c => c.id === value);
}
// A themed board: every word from the chosen category, never mixed.
// Small categories (transport 5-7 words) cap the board at their pool
// size and relax the cooldown instead of borrowing other themes.
export function packForCategory(n: number, words: WordEntry[], category: WordCategory, blocked: Iterable<string> = []): { word: string; picture: string }[] {
  const pool = wordsInCategory(words, category);
  if (category === 'all' || pool.length >= 12) return packFor(n, pool, blocked);
  const blockedSet = new Set([...blocked].map(w => w.toUpperCase()));
  const open = pool.filter(entry => !blockedSet.has((Array.isArray(entry) ? entry[0] : entry.word).toUpperCase()));
  return packFor(n, open.length >= 3 ? open : pool, []);
}

export function difficultyScore(pack: { word: string }[], board = boardFor(pack.reduce((n, w) => n + w.word.length, 0))): number {
  const letters = pack.reduce((n, w) => n + w.word.length, 0);
  const avgLen = pack.length ? letters / pack.length : 0;
  return pack.length * 8 + letters * 3 + avgLen * 4 + board.cols * board.rows;
}
// v45 counter (Fabio): completed/total only -- the number increments when
// a word is finished, never when it merely starts. Last word incomplete
// reads 3/4, not 4/4.
export function completedWordCount(state: LevelState, pending: Iterable<number> = []): number {
  const pendingSet = new Set(pending);
  return state.words.filter(w => {
    const end = w.start + w.word.length;
    return state.next >= end && ![...pendingSet].some(g => g >= w.start && g < end);
  }).length;
}
export function currentWord(state: LevelState): PackWord {
  return [...state.words].reverse().find(w => state.next >= w.start && state.next < w.start + w.word.length)
    ?? (state.words[state.words.length - 1] as PackWord);
}

// After a successful tap, return the word that just became complete.
export function completedWord(prev: LevelState, next: LevelState): PackWord | null {
  if (next.next <= prev.next) return null;
  return prev.words.find(w => prev.next < w.start + w.word.length && next.next >= w.start + w.word.length) ?? null;
}

export const LEVEL_SNAPSHOT_VERSION = 1;
export interface LevelSnapshot {
  v: number;
  n: number;
  lang: string;
  state: LevelState;
  wordHintCount: number;
  revealedWord: boolean;
  hintPiece: string | null;
  streak: number;
}

const SNAPSHOT_DIRS = new Set<Dir>(['up', 'down', 'left', 'right']);

function isCell(value: unknown): value is Cell {
  return Array.isArray(value) && value.length === 2 && Number.isInteger(value[0]) && Number.isInteger(value[1]);
}

function isPiece(value: unknown): value is Piece {
  if (!value || typeof value !== 'object') return false;
  const piece = value as Piece;
  return typeof piece.id === 'string'
    && typeof piece.letter === 'string'
    && Number.isInteger(piece.order)
    && Number.isInteger(piece.wordIndex)
    && SNAPSHOT_DIRS.has(piece.dir)
    && isCell(piece.head)
    && Array.isArray(piece.path)
    && piece.path.every(isCell)
    && typeof piece.animal === 'string';
}

function isPackWord(value: unknown): value is PackWord {
  if (!value || typeof value !== 'object') return false;
  const word = value as PackWord;
  return typeof word.word === 'string' && typeof word.picture === 'string' && Number.isInteger(word.start);
}

export function isLevelState(value: unknown): value is LevelState {
  if (!value || typeof value !== 'object') return false;
  const state = value as LevelState;
  return typeof state.word === 'string'
    && Array.isArray(state.words) && state.words.every(isPackWord)
    && Number.isInteger(state.total)
    && Number.isInteger(state.cols) && state.cols > 0
    && Number.isInteger(state.rows) && state.rows > 0
    && Array.isArray(state.pieces) && state.pieces.every(isPiece)
    && Number.isInteger(state.next) && state.next >= 0
    && Number.isInteger(state.hints) && state.hints >= 0
    && Number.isInteger(state.mistakes) && state.mistakes >= 0
    && typeof state.done === 'boolean'
    && typeof state.picture === 'string';
}

export function parseLevelSnapshot(raw: unknown, n: number, lang: string): LevelSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const snap = raw as LevelSnapshot;
  if (snap.v !== LEVEL_SNAPSHOT_VERSION) return null;
  if (snap.n !== n || snap.lang !== lang) return null;
  if (!isLevelState(snap.state) || snap.state.done) return null;
  if (!Number.isInteger(snap.wordHintCount) || snap.wordHintCount < 0) return null;
  if (typeof snap.revealedWord !== 'boolean') return null;
  if (snap.hintPiece !== null && typeof snap.hintPiece !== 'string') return null;
  if (!Number.isInteger(snap.streak) || snap.streak < 0) return null;
  return {
    v: snap.v, n: snap.n, lang: snap.lang, state: snap.state,
    wordHintCount: snap.wordHintCount, revealedWord: snap.revealedWord,
    hintPiece: snap.hintPiece, streak: snap.streak,
  };
}
