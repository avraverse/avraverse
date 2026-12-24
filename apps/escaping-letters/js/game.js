// Pure game logic (no DOM): level generation, moves and solver.
// Each piece: { id, letter, idx (position in the word), r, c, dir: 'U'|'D'|'L'|'R' }

export const DIRS = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
const DIR_KEYS = Object.keys(DIRS);

function rng(seed) {
  // mulberry32: reproducible levels from a seed
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pathCells(size, r, c, dir) {
  const [dr, dc] = DIRS[dir];
  const out = [];
  let y = r + dr, x = c + dc;
  while (y >= 0 && y < size && x >= 0 && x < size) { out.push([y, x]); y += dr; x += dc; }
  return out;
}

export function isPathClear(size, pieces, p) {
  const occ = new Set(pieces.filter(q => q !== p).map(q => q.r * size + q.c));
  return pathCells(size, p.r, p.c, p.dir).every(([y, x]) => !occ.has(y * size + x));
}

export function boardSize(word) {
  return word.length <= 5 ? 5 : word.length <= 7 ? 6 : 7;
}

/**
 * Generates a level that is solvable by construction.
 * Letters are placed from last to first: the path of each piece i is clear of the
 * pieces j>i (the ones still on the board when it is its turn to leave).
 * Positions that block the paths of placed pieces are preferred: that makes the puzzle.
 */
export function generateLevel(word, seed = 1) {
  const letters = [...word];
  const size = boardSize(word);
  const rand = rng(seed);
  for (let attempt = 0; attempt < 200; attempt++) {
    const placed = [];
    let ok = true;
    for (let i = letters.length - 1; i >= 0; i--) {
      const cands = [];
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (placed.some(q => q.r === r && q.c === c)) continue;
        for (const dir of DIR_KEYS) {
          const piece = { id: i, letter: letters[i], idx: i, r, c, dir };
          if (!isPathClear(size, placed, piece)) continue;
          // how many paths of placed pieces this cell blocks
          const blocks = placed.filter(q =>
            pathCells(size, q.r, q.c, q.dir).some(([y, x]) => y === r && x === c)).length;
          // avoid pieces at the edge facing outwards (they leave too easily)
          const free = pathCells(size, r, c, dir).length;
          cands.push({ piece, w: 1 + blocks * 4 + Math.min(free, 3) * 0.5 });
        }
      }
      if (!cands.length) { ok = false; break; }
      const total = cands.reduce((s, x) => s + x.w, 0);
      let t = rand() * total, pick = cands[0];
      for (const cnd of cands) { t -= cnd.w; if (t <= 0) { pick = cnd; break; } }
      placed.push(pick.piece);
    }
    if (!ok) continue;
    // at least a third of the pieces must start blocked (otherwise it is only spelling)
    const blocked = placed.filter(p => !isPathClear(size, placed, p)).length;
    if (blocked < Math.floor(letters.length / 3) && attempt < 180) continue;
    return { word, size, pieces: placed.sort((a, b) => a.idx - b.idx) };
  }
  throw new Error('Could not generate the level for ' + word);
}

/** Can the word still be finished from this state? (small DFS, short words) */
export function canSolve(size, pieces, word, pos) {
  if (pos >= word.length) return true;
  const need = word[pos];
  for (const p of pieces) {
    if (p.letter !== need || !isPathClear(size, pieces, p)) continue;
    if (canSolve(size, pieces.filter(q => q !== p), word, pos + 1)) return true;
  }
  return false;
}

/**
 * Result of tapping a piece:
 *  'escape'  → it leaves and adds the letter
 *  'blocked' → the path is occupied (it bounces, no penalty)
 *  'wrong'   → it is not the next letter (loses a heart)
 *  'trap'    → right letter, but this copy would leave the level unsolvable (hint: try the other one)
 */
export function tap(state, piece) {
  const need = state.word[state.pos];
  if (piece.letter !== need) return 'wrong';
  if (!isPathClear(state.size, state.pieces, piece)) return 'blocked';
  const rest = state.pieces.filter(q => q !== piece);
  if (!canSolve(state.size, rest, state.word, state.pos + 1)) return 'trap';
  state.pieces = rest;
  state.pos += 1;
  return 'escape';
}
