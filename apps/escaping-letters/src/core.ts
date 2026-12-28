// Escaping Letters core: pure logic, no DOM.
// The arrows ARE the letters: each piece is a bending path of tiles that all
// show the same letter on the head (body tiles are dots in the UI). The head
// tile points the escape direction; tapping a
// piece slides the whole letter-path off the board when its lane is clear.
// Pieces must escape in word order, so spelling and order-thinking combine.
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Cell = [number, number];
export interface Piece { id: string; letter: string; order: number; path: Cell[]; dir: Dir; head: Cell; animal: string }
export interface LevelState { word: string; cols: number; rows: number; pieces: Piece[]; next: number; hints: number; mistakes: number; done: boolean; picture: string }
export interface TapResult { ok: boolean; reason?: string; state: LevelState }
export type WordEntry = [string, string] | { word: string; emoji: string };
export const DIRS: Record<Dir, Cell> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS) as Dir[];
export const WORDS: WordEntry[] = [['SOL','☀️'],['LUNA','🌙'],['GATO','🐱'],['PERRO','🐶'],['CASA','🏠'],['ARBOL','🌳'],['FLOR','🌸'],['MAR','🌊'],['PAN','🍞'],['LECHE','🥛']];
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
  pt: {A:'a',B:'bê',C:'cê',D:'dê',E:'e',F:'efe',G:'gê',H:'agá',I:'i',J:'jota',K:'cá',L:'ele',M:'eme',N:'ene',O:'o',P:'pê',Q:'quê',R:'erre',S:'esse',T:'tê',U:'u',V:'vê',W:'dáblio',X:'xis',Y:'ípsilon',Z:'zê'},
};
export function letterName(letter: string, lang = 'es'): string {
  return (LETTER_NAMES[lang] || SOUNDS)[letter] || SOUNDS[letter] || letter.toLowerCase();
}
const LETTER_PHRASE: Record<string, (n: string) => string> = {
  es: n => `¡${n}! La letra ${n}.`,
  en: n => `${n}! The letter ${n}.`,
  it: n => `${n}! La lettera ${n}.`,
  fr: n => `${n} ! La lettre ${n}.`,
  de: n => `${n}! Der Buchstabe ${n}.`,
  pt: n => `${n}! A letra ${n}.`,
};
export function spokenLetter(letter: string, lang = 'es'): string {
  return ((LETTER_PHRASE[lang] ?? LETTER_PHRASE.es) as (n: string) => string)(letterName(letter, lang));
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

function randomPath(rand: () => number, cols: number, rows: number, occupied: Set<string>, length: number): { path: Cell[]; dir: Dir } | null {
  for (let tries = 0; tries < 400; tries++) {
    const start: Cell = [Math.floor(rand() * cols), Math.floor(rand() * rows)];
    if (occupied.has(key(start[0], start[1]))) continue;
    const path: Cell[] = [start];
    const used = new Set([key(start[0], start[1])]);
    while (path.length < length) {
      const [cx, cy] = path[path.length - 1] as Cell;
      const options = DIR_NAMES
        .map((d): Cell => [cx + (DIRS[d] as Cell)[0], cy + (DIRS[d] as Cell)[1]])
        .filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && !used.has(key(x, y)) && !occupied.has(key(x, y)));
      if (!options.length) break;
      const prev: Cell | null = path.length > 1 ? [cx - (path[path.length-2] as Cell)[0], cy - (path[path.length-2] as Cell)[1]] : null;
      const turning = prev ? options.filter(([x, y]) => x - cx !== prev[0] || y - cy !== prev[1]) : options;
      const pool = turning.length && rand() < 0.75 ? turning : options;
      const next = pool[Math.floor(rand() * pool.length)] as Cell;
      path.push(next); used.add(key(next[0], next[1]));
    }
    if (path.length < length || bends(path) < 1) continue;
    const [hx, hy] = path[path.length - 1] as Cell;
    const [px, py] = path[path.length - 2] as Cell;
    const dir = DIR_NAMES.find(d => (DIRS[d] as Cell)[0] === hx - px && (DIRS[d] as Cell)[1] === hy - py) as Dir;
    if (laneFree(path, dir, cols, rows, occupied)) return { path, dir };
  }
  return null;
}

export function createLevel(word = 'SOL', seed = 1, picture?: string): LevelState {
  word = word.toUpperCase();
  const cols = word.length >= 6 ? 7 : 6;
  const rows = cols;
  const length = 4; // short paths: one clear head + dotted body, less visual noise
  for (let attempt = 0; attempt < 300; attempt++) {
    const rand = rng(seed * 7919 + attempt * 104729 + word.length);
    const occupied = new Set<string>();
    const pieces = new Array<Piece>(word.length);
    let ok = true;
    // Place in reverse escape order: when letter i escapes, letters after it
    // are still on the board, so its lane must avoid exactly those pieces.
    // That guarantees the word-order solution always exists.
    for (let i = word.length - 1; i >= 0; i--) {
      const placed = randomPath(rand, cols, rows, occupied, length);
      if (!placed) { ok = false; break; }
      placed.path.forEach(([x, y]) => { occupied.add(key(x, y)); });
      pieces[i] = {
        id: `p${i}`, letter: word[i] as string, order: i,
        path: placed.path, dir: placed.dir,
        head: placed.path[placed.path.length - 1] as Cell,
        animal: ANIMALS[i % ANIMALS.length] as string,
      };
    }
    if (ok) {
      return {
        word, cols, rows, pieces, next: 0, hints: 0, mistakes: 0, done: false,
        picture: picture || (WORDS.find(w => Array.isArray(w) && w[0] === word) as [string, string] | undefined)?.[1] || '⭐',
      };
    }
  }
  throw new Error(`could not generate level for ${word}`);
}

export function canEscape(state: LevelState, id: string): boolean {
  const p = state.pieces.find(q => q.id === id);
  if (!p) return false;
  const occupied = new Set<string>();
  state.pieces.filter(q => q.id !== id).forEach(q => { q.path.forEach(([x, y]) => { occupied.add(key(x, y)); }); });
  return laneFree(p.path, p.dir, state.cols, state.rows, occupied);
}

export function tap(state: LevelState, id: string): TapResult {
  const p = state.pieces.find(q => q.id === id);
  if (!p) return { ok: false, reason: 'missing', state };
  if (p.order !== state.next) {
    return { ok: false, reason: 'wrong-letter', state: { ...state, mistakes: state.mistakes + 1 } };
  }
  if (!canEscape(state, id)) return { ok: false, reason: 'blocked', state };
  const next = state.next + 1;
  return {
    ok: true,
    state: { ...state, pieces: state.pieces.filter(q => q.id !== id), next, done: next >= state.word.length },
  };
}

export function hint(state: LevelState, step = state.hints): { kind: string; pieceId?: string; letter: string; sound: string; dir?: Dir; message: string } {
  const target = state.pieces.find(p => p.order === state.next);
  const kinds = ['lane', 'sound', 'outline'];
  const kind = kinds[Math.min(step, 2)] as string;
  const letter = state.word[state.next] as string;
  return {
    kind, pieceId: target?.id, letter,
    sound: SOUNDS[letter] ?? letter,
    dir: target?.dir,
    message: kind === 'lane' ? 'Mira qué camino está libre'
      : kind === 'sound' ? 'Escucha el sonido' : 'Mira la forma de la letra',
  };
}

export function score(state: Pick<LevelState, 'hints' | 'mistakes'>): number {
  return Math.max(1, 3 - (state.hints >= 2 ? 1 : 0) - (state.mistakes >= 1 ? 1 : 0));
}

export function levelFor(n: number, words: WordEntry[] = WORDS): [string, string] {
  const w = words[n % words.length] as WordEntry;
  return Array.isArray(w) ? w : [w.word.toUpperCase(), w.emoji];
}
