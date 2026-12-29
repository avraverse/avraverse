/** @vitest-environment happy-dom */
import { beforeEach, expect, test } from 'vitest';
import {
  CROUCH_SCALE,
  ESCAPE_TIMING,
  LEGS_FADE_START,
  cancelAllEscapeAnimations,
  crouchScaleAt,
  dirVector,
  easeInOutCubic,
  escapeDurationMs,
  leapControlPoint,
  leapScale,
  leapTilt,
  legSideForDir,
  legSideForMotion,
  playEscapeFlight,
  quadraticBezier,
  runLegPose,
  sprintTilt,
  stridePhase,
  sprintExitTopLeft,
  verticalLegPose,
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

test('left, right and up tiles keep legs on the bottom edge', () => {
  expect(legSideForDir('right')).toBe('bottom');
  expect(legSideForDir('left')).toBe('bottom');
  expect(legSideForDir('up')).toBe('bottom');
});

test('down tiles put legs on the trailing top edge so the tile never crushes them', () => {
  expect(legSideForDir('down')).toBe('top');
});

test('diagonal motion places legs on the trailing side of the vector', () => {
  expect(legSideForMotion(1, 1)).toBe('top');
  expect(legSideForMotion(-1, 1)).toBe('top');
  expect(legSideForMotion(1, -1)).toBe('bottom');
  expect(legSideForMotion(-1, -1)).toBe('bottom');
  expect(legSideForMotion(1, 0.2)).toBe('left');
  expect(legSideForMotion(-1, 0.2)).toBe('right');
});

test('sprint exit sits just outside the board along the arrow, tile stays full size', () => {
  const right = sprintExitTopLeft(tile, board, 'right');
  expect(right.x).toBeGreaterThan(board.left + board.width);
  expect(right.y).toBe(tile.top);

  const left = sprintExitTopLeft(tile, board, 'left');
  expect(left.x + tile.width).toBeLessThan(board.left);
  expect(left.y).toBe(tile.top);

  const up = sprintExitTopLeft(tile, board, 'up');
  expect(up.y + tile.height).toBeLessThan(board.top);
  expect(up.x).toBe(tile.left);

  const down = sprintExitTopLeft(tile, board, 'down');
  expect(down.y).toBeGreaterThan(board.top + board.height);
  expect(down.x).toBe(tile.left);
});

test('anticipation crouch reaches the cartoon squash scale', () => {
  expect(crouchScaleAt(0)).toEqual({ x: 1, y: 1 });
  const crouched = crouchScaleAt(1);
  expect(crouched.x).toBeCloseTo(CROUCH_SCALE.x);
  expect(crouched.y).toBeCloseTo(CROUCH_SCALE.y);
});

test('quadratic bezier starts at the exit, ends at the slot, and bows outward', () => {
  const from = { x: 200, y: 260 };
  const to = { x: 180, y: 140 };
  const control = leapControlPoint(from, to, board);
  expect(quadraticBezier(from, control, to, 0)).toEqual(from);
  expect(quadraticBezier(from, control, to, 1)).toEqual(to);
  const mid = quadraticBezier(from, control, to, 0.5);
  expect(mid.y).toBeLessThan((from.y + to.y) / 2);
  expect(control.y).toBeLessThan(to.y);
  expect(Math.abs(control.x - (from.x + to.x) / 2)).toBeGreaterThan(40);
});

test('leap scale matches the question-mark slot and tilt peaks mid-air', () => {
  expect(leapScale(0, tile.width, slot.width)).toBe(1);
  expect(leapScale(1, tile.width, slot.width)).toBeCloseTo(slot.width / tile.width);
  expect(leapTilt(0, 'up')).toBeCloseTo(0);
  expect(leapTilt(1, 'up')).toBeCloseTo(0);
  expect(Math.abs(leapTilt(0.5, 'right'))).toBeCloseTo(0.2);
  expect(Math.sign(leapTilt(0.5, 'left'))).toBe(-1);
});

test('full Sprint and Leap timing stays near one second and reduced motion is shorter', () => {
  expect(ESCAPE_TIMING.crouchMs).toBe(130);
  expect(ESCAPE_TIMING.sprintMs).toBe(420);
  expect(ESCAPE_TIMING.leapMs).toBe(400);
  expect(escapeDurationMs(false)).toBe(950);
  expect(escapeDurationMs(true)).toBeLessThan(escapeDurationMs(false));
  expect(LEGS_FADE_START).toBe(0.7);
  expect(easeInOutCubic(0)).toBe(0);
  expect(easeInOutCubic(1)).toBe(1);
});

test('playEscapeFlight mounts a full-size overlay clone with directional legs', async () => {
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
  expect(flyer?.dataset.phase).toBe('crouch');
  expect(flyer?.style.width).toBe('64px');
  expect(flyer?.style.height).toBe('64px');
  expect(flyer?.querySelector('.escape-legs')?.getAttribute('data-side')).toBe('bottom');
  expect(flyer?.querySelectorAll('.escape-shoe')).toHaveLength(2);
  expect(flyer?.querySelectorAll('.escape-shin')).toHaveLength(2);
  expect(flyer?.querySelectorAll('.escape-speed span')).toHaveLength(3);
  cancelAllEscapeAnimations();
  await flyerReady;
  expect(document.querySelectorAll('.escape-flyer')).toHaveLength(0);
});

test('a down flyer hangs its legs from the top edge', async () => {
  const done = playEscapeFlight({
    letter: 'L',
    dir: 'down',
    colors: ['#1d4ed8', '#1e3a8a'],
    tileRect: tile,
    boardRect: board,
    slotRect: slot,
    reducedMotion: false,
  });
  const flyer = document.querySelector<HTMLElement>('.escape-flyer');
  expect(flyer?.querySelector('.escape-legs')?.getAttribute('data-side')).toBe('top');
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
  expect(document.querySelectorAll('.escape-dust')).toHaveLength(0);
});

test('run cycle: knee bends on swing-through, extends on reach and push-off', () => {
  const swingThrough = runLegPose('right', 0, -1);
  const reach = runLegPose('right', 0.25, -1);
  const pushOff = runLegPose('right', 0.75, -1);
  const knee = (pose: { shin: string }): number => Number(/rotate\((-?[\d.]+)deg\)/.exec(pose.shin)?.[1]);
  expect(knee(swingThrough)).toBeLessThan(-60);
  expect(knee(reach)).toBeGreaterThan(-20);
  expect(knee(pushOff)).toBeGreaterThan(-20);
  // Thigh reaches forward, then drives back for push-off.
  expect(reach.thigh).toContain('rotate(42.0deg)');
  expect(pushOff.thigh).toContain('rotate(-42.0deg)');
  // Shoe rotates toe-up on reach, toe-off at push-off, never flat both times.
  expect(reach.shoe).toContain('rotate(-24.0deg)');
  expect(pushOff.shoe).toContain('rotate(40.0deg)');
  // Left mirrors the swing into the run direction.
  expect(runLegPose('left', 0.25, -1).thigh).toContain('rotate(-42.0deg)');
});

test('variant A vertical legs trail outside the tile, never translating into it', () => {
  for (const dir of ['up', 'down'] as const) {
    for (let i = 0; i < 20; i++) {
      for (const side of [-1, 1] as const) {
        const pose = runLegPose(dir, i / 20, side);
        const ty = /translateY\((-?[\d.]+)px\)/.exec(pose.thigh);
        expect(Number(ty?.[1] ?? 0)).toBeGreaterThanOrEqual(0);
      }
    }
  }
  // Down reuses the up local pose; the flipped container mirrors it.
  expect(runLegPose('down', 0.3, -1)).toEqual(runLegPose('up', 0.3, -1));
  expect(verticalLegPose('down', 1).a).toBe(verticalLegPose('up', 1).a);
});

test('stride fits at least two full cycles into the sprint, tilt leans forward', () => {
  expect(ESCAPE_TIMING.sprintMs / 190).toBeGreaterThanOrEqual(2);
  expect(stridePhase(0)).toBe(0);
  expect(stridePhase(190)).toBe(0);
  expect(stridePhase(95)).toBeCloseTo(0.5);
  expect(sprintTilt('right', 0)).toBeGreaterThan(0);
  expect(sprintTilt('left', 0)).toBeLessThan(0);
});
