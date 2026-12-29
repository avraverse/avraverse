/** @vitest-environment happy-dom */
import { beforeEach, expect, test } from 'vitest';
import {
  ESCAPE_TIMING,
  GHOST_COUNT,
  LEAN_RAD,
  cancelAllEscapeAnimations,
  dirVector,
  easeInOutCubic,
  escapeDurationMs,
  ghostTrail,
  glideControlPoint,
  glideScale,
  playEscapeFlight,
  quadraticBezier,
  settleBounceScale,
  slideExitTopLeft,
  slideLean,
  slideTilt,
  wobbleOffset,
  type Rect,
} from './escape-animation';

const tile: Rect = { left: 120, top: 400, width: 64, height: 64 };
const board: Rect = { left: 40, top: 280, width: 320, height: 320 };
const slot: Rect = { left: 160, top: 120, width: 36, height: 40 };

beforeEach(() => {
  cancelAllEscapeAnimations();
  document.body.innerHTML = '';
});

test('cardinal directions keep a unit vector', () => {
  expect(dirVector('right')).toEqual({ x: 1, y: 0 });
  expect(dirVector('left')).toEqual({ x: -1, y: 0 });
  expect(dirVector('up')).toEqual({ x: 0, y: -1 });
  expect(dirVector('down')).toEqual({ x: 0, y: 1 });
});

test('slide exit sits just outside the board along the arrow, tile stays full size', () => {
  const right = slideExitTopLeft(tile, board, 'right');
  expect(right.x).toBeGreaterThan(board.left + board.width);
  expect(right.y).toBe(tile.top);

  const left = slideExitTopLeft(tile, board, 'left');
  expect(left.x + tile.width).toBeLessThan(board.left);
  expect(left.y).toBe(tile.top);

  const up = slideExitTopLeft(tile, board, 'up');
  expect(up.y + tile.height).toBeLessThan(board.top);
  expect(up.x).toBe(tile.left);

  const down = slideExitTopLeft(tile, board, 'down');
  expect(down.y).toBeGreaterThan(board.top + board.height);
  expect(down.x).toBe(tile.left);
});

test('lean points into travel and stays small enough to read the letter', () => {
  expect(slideLean('right')).toBe(LEAN_RAD);
  expect(slideLean('left')).toBe(-LEAN_RAD);
  expect(slideLean('down')).toBeGreaterThan(0);
  expect(slideLean('up')).toBeLessThan(0);
  for (const dir of ['right', 'left', 'up', 'down'] as const) {
    for (let ms = 0; ms <= ESCAPE_TIMING.slideMs; ms += 40) {
      expect(Math.abs(slideTilt(dir, ms))).toBeLessThan(0.16);
    }
  }
});

test('wobble sways perpendicular to travel and rests at both ends', () => {
  expect(wobbleOffset('right', 0)).toEqual({ x: 0, y: 0 });
  expect(wobbleOffset('right', ESCAPE_TIMING.slideMs).y).toBeCloseTo(0);
  const midRight = wobbleOffset('right', ESCAPE_TIMING.slideMs / 8);
  expect(midRight.x).toBe(0);
  expect(Math.abs(midRight.y)).toBeGreaterThan(0);
  const midDown = wobbleOffset('down', ESCAPE_TIMING.slideMs / 8);
  expect(midDown.y).toBe(0);
  expect(Math.abs(midDown.x)).toBeGreaterThan(0);
});

test('ghost trail trails opposite travel, strongest mid-slide, gone at the ends', () => {
  for (const dir of ['right', 'left', 'up', 'down'] as const) {
    const motion = dirVector(dir);
    const mid = ghostTrail(dir, 0.5);
    expect(mid).toHaveLength(GHOST_COUNT);
    for (const ghost of mid) {
      expect(ghost.offset.x * motion.x + ghost.offset.y * motion.y).toBeLessThan(0);
      expect(ghost.opacity).toBeGreaterThan(0);
    }
    expect(mid[0]?.opacity ?? 0).toBeGreaterThan(mid[GHOST_COUNT - 1]?.opacity ?? 0);
    for (const end of [ghostTrail(dir, 0), ghostTrail(dir, 1)]) {
      for (const ghost of end) expect(ghost.opacity).toBe(0);
    }
  }
});

test('quadratic bezier starts at the exit, ends at the slot, and bows outward', () => {
  const from = { x: 200, y: 260 };
  const to = { x: 180, y: 140 };
  const control = glideControlPoint(from, to, board);
  expect(quadraticBezier(from, control, to, 0)).toEqual(from);
  expect(quadraticBezier(from, control, to, 1)).toEqual(to);
  const mid = quadraticBezier(from, control, to, 0.5);
  expect(mid.y).toBeLessThan((from.y + to.y) / 2);
  expect(control.y).toBeLessThan(to.y);
  expect(Math.abs(control.x - (from.x + to.x) / 2)).toBeGreaterThan(40);
});

test('settle scale matches the slot and the end bounce returns to rest', () => {
  expect(glideScale(0, tile.width, slot.width)).toBe(1);
  expect(glideScale(1, tile.width, slot.width)).toBeCloseTo(slot.width / tile.width);
  expect(settleBounceScale(0)).toBe(1);
  expect(settleBounceScale(0.65)).toBe(1);
  expect(settleBounceScale(0.825)).toBeCloseTo(1.1);
  expect(settleBounceScale(1)).toBeCloseTo(1);
});

test('slide and wobble timing is about one second, reduced motion is a short glide', () => {
  expect(ESCAPE_TIMING.leanMs).toBe(120);
  expect(ESCAPE_TIMING.slideMs).toBe(560);
  expect(ESCAPE_TIMING.settleMs).toBe(340);
  expect(escapeDurationMs(false)).toBe(1020);
  expect(escapeDurationMs(true)).toBe(240);
  expect(easeInOutCubic(0)).toBe(0);
  expect(easeInOutCubic(1)).toBe(1);
  expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
});

test('playEscapeFlight mounts a full-size overlay clone with ghost trail and no legs', async () => {
  const flyerReady = playEscapeFlight({
    letter: 'A',
    dir: 'up',
    colors: ['#e11d48', '#9f1239'],
    tileRect: tile,
    boardRect: board,
    slotRect: slot,
    reducedMotion: false,
  });
  const flyer = document.querySelector<HTMLElement>('.escape-flyer');
  expect(flyer).toBeTruthy();
  expect(flyer?.dataset.dir).toBe('up');
  expect(flyer?.dataset.phase).toBe('lean');
  expect(flyer?.style.width).toBe('64px');
  expect(flyer?.style.height).toBe('64px');
  expect(flyer?.querySelectorAll('.escape-ghost')).toHaveLength(GHOST_COUNT);
  expect(flyer?.querySelectorAll('.escape-legs, .escape-leg, .escape-shin, .escape-shoe')).toHaveLength(0);
  expect(flyer?.querySelectorAll('.escape-speed, .escape-dust')).toHaveLength(0);
  cancelAllEscapeAnimations();
  await flyerReady;
  expect(document.querySelectorAll('.escape-flyer')).toHaveLength(0);
});

test('every direction flies without legs, shoes, dust or speed lines', async () => {
  for (const dir of ['right', 'left', 'up', 'down'] as const) {
    const done = playEscapeFlight({
      letter: 'L',
      dir,
      colors: ['#1d4ed8', '#1e3a8a'],
      tileRect: tile,
      boardRect: board,
      slotRect: slot,
      reducedMotion: false,
    });
    const flyer = document.querySelector<HTMLElement>('.escape-flyer');
    expect(flyer?.dataset.dir).toBe(dir);
    expect(flyer?.querySelectorAll('.escape-legs, .escape-shoe, .escape-dust, .escape-speed')).toHaveLength(0);
    cancelAllEscapeAnimations();
    await done;
  }
});

test('reduced motion is a simple glide with no ghost trail or wobble', async () => {
  const done = playEscapeFlight({
    letter: 'R',
    dir: 'right',
    colors: ['#047857', '#064e3b'],
    tileRect: tile,
    boardRect: board,
    slotRect: slot,
    reducedMotion: true,
  });
  const flyer = document.querySelector<HTMLElement>('.escape-flyer');
  expect(flyer?.dataset.phase).toBe('glide');
  expect(flyer?.querySelectorAll('.escape-ghost')).toHaveLength(0);
  cancelAllEscapeAnimations();
  await done;
});

test('cancelAllEscapeAnimations clears every in-flight overlay', async () => {
  const first = playEscapeFlight({
    letter: 'S',
    dir: 'right',
    colors: ['#047857', '#064e3b'],
    tileRect: tile,
    boardRect: board,
    slotRect: slot,
    reducedMotion: false,
  });
  const second = playEscapeFlight({
    letter: 'O',
    dir: 'left',
    colors: ['#d97706', '#92400e'],
    tileRect: { ...tile, left: 200 },
    boardRect: board,
    slotRect: slot,
    reducedMotion: false,
  });
  expect(document.querySelectorAll('.escape-flyer')).toHaveLength(2);
  cancelAllEscapeAnimations();
  await Promise.all([first, second]);
  expect(document.querySelectorAll('.escape-flyer')).toHaveLength(0);
  expect(document.querySelectorAll('.escape-ghost')).toHaveLength(0);
});

test('rapid consecutive flights stay independent and both land', async () => {
  let landed = 0;
  const flights = [0, 1, 2].map(i =>
    playEscapeFlight({
      letter: 'ABC'.charAt(i),
      dir: 'right',
      colors: ['#047857', '#064e3b'],
      tileRect: { ...tile, left: 60 + i * 70 },
      boardRect: board,
      slotRect: { ...slot, left: 120 + i * 44 },
      reducedMotion: true,
      onLand: () => landed++,
    }),
  );
  expect(document.querySelectorAll('.escape-flyer')).toHaveLength(3);
  await Promise.all(flights);
  expect(landed).toBe(3);
  expect(document.querySelectorAll('.escape-flyer')).toHaveLength(0);
});
