// Sprint & Leap: viewport overlay escape for a tapped letter tile.
// Position, scale, tilt and stride are driven by requestAnimationFrame so
// mobile Safari and Android Chrome stay smooth. CSS only paints the clone.

import type { Dir } from './core';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export type LegSide = 'bottom' | 'top' | 'left' | 'right';

export const ESCAPE_TIMING = {
  crouchMs: 130,
  sprintMs: 420,
  leapMs: 400,
  reducedMs: 240,
  landingPopMs: 340,
} as const;

export const CROUCH_SCALE = { x: 1.16, y: 0.84 } as const;
export const LEAP_TILT_RAD = 0.2;
export const SPRINT_BOUNCE_PX = 6;
export const UP_WIGGLE_PX = 2.5;
export const LEGS_FADE_START = 0.7;
export const SPRINT_EXIT_GAP = 12;
/** One full stride (both legs) in ms: the 420ms sprint shows >2 strides. */
export const STRIDE_MS = 190;

const ARROW_POINTS: Record<Dir, string> = {
  right: '0,14 52,14 52,0 100,50 52,100 52,86 0,86',
  left: '100,14 48,14 48,0 0,50 48,100 48,86 100,86',
  up: '14,100 14,48 0,48 50,0 100,48 86,48 86,100',
  down: '14,0 14,52 0,52 50,100 100,52 86,52 86,0',
};

const SPARK_COLORS = ['#ffb703', '#ef476f', '#06d6a0', '#4361ee', '#7c3aed', '#ff7b00'];

export interface EscapeFlightOptions {
  letter: string;
  /** Letra ligada mode: render the flying letter in joined cursive too. */
  cursive?: boolean;
  dir: Dir;
  colors: [string, string];
  tileRect: Rect;
  boardRect: Rect;
  slotRect: Rect;
  reducedMotion?: boolean;
  onLand?: () => void;
}

interface Flight {
  cancel: () => void;
}

const flights = new Set<Flight>();
let flightSerial = 0;

export function dirVector(dir: Dir): Point {
  if (dir === 'right') return { x: 1, y: 0 };
  if (dir === 'left') return { x: -1, y: 0 };
  if (dir === 'up') return { x: 0, y: -1 };
  return { x: 0, y: 1 };
}

export function legSideForDir(dir: Dir): LegSide {
  return dir === 'down' ? 'top' : 'bottom';
}

export function legSideForMotion(dx: number, dy: number): LegSide {
  if (dx === 0 && dy === 0) return 'bottom';
  if (dx === 0 && dy < 0) return 'bottom';
  if (dx === 0 && dy > 0) return 'top';
  if (dy === 0) return 'bottom';
  if (Math.abs(dy) >= Math.abs(dx)) return dy > 0 ? 'top' : 'bottom';
  return dx > 0 ? 'left' : 'right';
}

export function sprintExitTopLeft(tile: Rect, board: Rect, dir: Dir, gap = SPRINT_EXIT_GAP): Point {
  if (dir === 'right') return { x: board.left + board.width + gap, y: tile.top };
  if (dir === 'left') return { x: board.left - tile.width - gap, y: tile.top };
  if (dir === 'up') return { x: tile.left, y: board.top - tile.height - gap };
  return { x: tile.left, y: board.top + board.height + gap };
}

export function quadraticBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export function leapControlPoint(from: Point, to: Point, board: Rect): Point {
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const boardCenterX = board.left + board.width / 2;
  const side = from.x <= boardCenterX ? -1 : 1;
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const outward = Math.max(78, dist * 0.3);
  // Arc beside the board and lift only a little above the slot so the tile
  // never cuts back through the letters or overshoots the target.
  return {
    x: mid.x + side * outward,
    y: Math.min(to.y - 28, mid.y - Math.max(36, dist * 0.08)),
  };
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) ** 3;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
}

export function crouchScaleAt(t: number): { x: number; y: number } {
  const e = easeOutCubic(t);
  return {
    x: 1 + (CROUCH_SCALE.x - 1) * e,
    y: 1 + (CROUCH_SCALE.y - 1) * e,
  };
}

export function leapScale(t: number, tileWidth: number, slotWidth: number): number {
  const target = tileWidth > 0 ? slotWidth / tileWidth : 1;
  return 1 + (target - 1) * clamp01(t);
}

export function leapTilt(t: number, dir: Dir): number {
  const sign = dir === 'left' || dir === 'down' ? -1 : 1;
  return Math.sin(clamp01(t) * Math.PI) * sign * LEAP_TILT_RAD;
}

export function escapeDurationMs(reducedMotion: boolean): number {
  if (reducedMotion) return ESCAPE_TIMING.reducedMs;
  return ESCAPE_TIMING.crouchMs + ESCAPE_TIMING.sprintMs + ESCAPE_TIMING.leapMs;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function rectCenter(rect: Rect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function ensureEscapeLayer(): HTMLElement {
  let layer = document.getElementById('escapeLayer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'escapeLayer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
  }
  return layer;
}

export function cancelAllEscapeAnimations(): void {
  for (const flight of [...flights]) flight.cancel();
  flights.clear();
  document.getElementById('escapeLayer')?.replaceChildren();
}

export function playLandingCelebration(slot: HTMLElement): void {
  slot.classList.remove('land-pop');
  void slot.offsetWidth;
  slot.classList.add('land-pop');
  window.setTimeout(() => slot.classList.remove('land-pop'), ESCAPE_TIMING.landingPopMs);
  if (prefersReducedMotion()) return;
  const box = slot.getBoundingClientRect();
  const layer = ensureEscapeLayer();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  for (let i = 0; i < 10; i++) {
    const spark = document.createElement('span');
    spark.className = 'escape-spark';
    const angle = (Math.PI * 2 * i) / 10;
    const dist = 16 + (i % 3) * 7;
    spark.style.left = `${cx}px`;
    spark.style.top = `${cy}px`;
    spark.style.background = SPARK_COLORS[i % SPARK_COLORS.length] as string;
    spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    layer.append(spark);
    window.setTimeout(() => spark.remove(), 420);
  }
}

export function playEscapeFlight(options: EscapeFlightOptions): Promise<void> {
  const reduced = options.reducedMotion ?? prefersReducedMotion();
  const layer = ensureEscapeLayer();
  const flyer = buildFlyer(options, reduced);
  layer.append(flyer);

  return new Promise(resolve => {
    let raf = 0;
    let settled = false;
    const started = performance.now();
    const duration = escapeDurationMs(reduced);
    const startCenter = rectCenter(options.tileRect);
    const exitTopLeft = sprintExitTopLeft(options.tileRect, options.boardRect, options.dir);
    const exitCenter = {
      x: exitTopLeft.x + options.tileRect.width / 2,
      y: exitTopLeft.y + options.tileRect.height / 2,
    };
    const slotCenter = rectCenter(options.slotRect);
    const control = leapControlPoint(exitCenter, slotCenter, options.boardRect);
    const motion = dirVector(options.dir);
    let lastPushOff = -1;

    const finish = (landed: boolean): void => {
      if (settled) return;
      settled = true;
      if (raf) cancelAnimationFrame(raf);
      flyer.remove();
      flights.delete(flight);
      if (landed) options.onLand?.();
      resolve();
    };

    const flight: Flight = { cancel: () => finish(false) };
    flights.add(flight);

    const tick = (now: number): void => {
      if (settled) return;
      const elapsed = now - started;
      if (reduced) {
        const t = easeInOutCubic(elapsed / duration);
        const center = {
          x: startCenter.x + (slotCenter.x - startCenter.x) * t,
          y: startCenter.y + (slotCenter.y - startCenter.y) * t,
        };
        const scale = leapScale(t, options.tileRect.width, options.slotRect.width);
        flyer.dataset.phase = t < 1 ? 'glide' : 'land';
        placeFlyer(flyer, center, options.tileRect, scale, scale, 0);
        setLegs(flyer, 0, 0, 1);
        if (elapsed >= duration) {
          finish(true);
          return;
        }
        raf = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < ESCAPE_TIMING.crouchMs) {
        const t = elapsed / ESCAPE_TIMING.crouchMs;
        const crouch = crouchScaleAt(t);
        flyer.dataset.phase = 'crouch';
        placeFlyer(flyer, startCenter, options.tileRect, crouch.x, crouch.y, 0);
        setLegs(flyer, t, elapsed, 1);
        raf = requestAnimationFrame(tick);
        return;
      }

      const sprintElapsed = elapsed - ESCAPE_TIMING.crouchMs;
      if (sprintElapsed < ESCAPE_TIMING.sprintMs) {
        const t = easeInOutCubic(sprintElapsed / ESCAPE_TIMING.sprintMs);
        const recover = Math.min(1, sprintElapsed / 70);
        const sx = CROUCH_SCALE.x + (1 - CROUCH_SCALE.x) * recover;
        const sy = CROUCH_SCALE.y + (1 - CROUCH_SCALE.y) * recover;
        const bounce = sprintBounce(options.dir, sprintElapsed);
        const center = {
          x: startCenter.x + (exitCenter.x - startCenter.x) * t + bounce.x,
          y: startCenter.y + (exitCenter.y - startCenter.y) * t + bounce.y,
        };
        flyer.dataset.phase = 'sprint';
        placeFlyer(flyer, center, options.tileRect, sx, sy, sprintTilt(options.dir, sprintElapsed));
        setLegs(flyer, 1, elapsed, 1);
        // One dust puff per push-off: each leg pushes once per stride,
        // so puffs land every half stride, synced to the feet.
        const pushOff = Math.floor((elapsed / STRIDE_MS) * 2);
        if (pushOff !== lastPushOff) {
          spawnDust(layer, center, options.tileRect, options.dir, motion);
          lastPushOff = pushOff;
        }
        raf = requestAnimationFrame(tick);
        return;
      }

      const leapElapsed = sprintElapsed - ESCAPE_TIMING.sprintMs;
      const t = easeInOutCubic(leapElapsed / ESCAPE_TIMING.leapMs);
      const center = quadraticBezier(exitCenter, control, slotCenter, t);
      const scale = leapScale(t, options.tileRect.width, options.slotRect.width);
      const tilt = leapTilt(t, options.dir);
      const legsOpacity = t < LEGS_FADE_START ? 1 : Math.max(0, 1 - (t - LEGS_FADE_START) / (1 - LEGS_FADE_START));
      flyer.dataset.phase = t < 1 ? 'leap' : 'land';
      placeFlyer(flyer, center, options.tileRect, scale, scale, tilt);
      setLegs(flyer, 1, elapsed, legsOpacity, true);
      if (leapElapsed >= ESCAPE_TIMING.leapMs) {
        finish(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
  });
}

function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t));
}

/** Stride phase in [0, 1): 0 swing-through, 0.25 reach, 0.5 stance, 0.75 push-off. */
export function stridePhase(elapsedMs: number): number {
  const p = (elapsedMs / STRIDE_MS) % 1;
  return p < 0 ? p + 1 : p;
}

function sprintBounce(dir: Dir, elapsed: number): Point {
  // Two bobs per stride, synced to the feet: the tile lifts as each leg
  // swings through and settles as it lands.
  const lift = Math.abs(Math.sin(stridePhase(elapsed) * Math.PI * 2));
  if (dir === 'up' || dir === 'down') {
    const surge = (lift - 0.5) * UP_WIGGLE_PX * 2;
    return { x: Math.sin(stridePhase(elapsed) * Math.PI * 4) * 1.2, y: dir === 'down' ? surge : -surge };
  }
  return { x: 0, y: -lift * SPRINT_BOUNCE_PX };
}

/** Slight forward lean into the run, breathing with the stride. */
export function sprintTilt(dir: Dir, elapsedMs: number): number {
  const breathe = Math.sin(stridePhase(elapsedMs) * Math.PI * 4) * 0.035;
  const lean = 0.07 + breathe;
  if (dir === 'right') return lean;
  if (dir === 'left') return -lean;
  if (dir === 'down') return lean * 0.6;
  return -lean * 0.6;
}

function placeFlyer(
  flyer: HTMLElement,
  center: Point,
  tile: Rect,
  scaleX: number,
  scaleY: number,
  tiltRad: number,
): void {
  flyer.style.width = `${tile.width}px`;
  flyer.style.height = `${tile.height}px`;
  flyer.style.left = `${center.x - tile.width / 2}px`;
  flyer.style.top = `${center.y - tile.height / 2}px`;
  flyer.style.transform = `rotate(${tiltRad}rad) scale(${scaleX}, ${scaleY})`;
}

function setLegs(
  flyer: HTMLElement,
  pop: number,
  elapsed: number,
  opacity: number,
  leapPose = false,
): void {
  const legs = flyer.querySelector<HTMLElement>('.escape-legs');
  if (!legs) return;
  legs.style.opacity = String(opacity * Math.min(1, pop * 1.4));
  const dir = (flyer.dataset.dir ?? 'right') as Dir;
  const phase = leapPose ? 0.3 : stridePhase(elapsed);
  applyLegPose(flyer, '.leg-a', runLegPose(dir, phase, -1));
  applyLegPose(flyer, '.leg-b', runLegPose(dir, phase + 0.5, 1));
}

function applyLegPose(flyer: HTMLElement, selector: string, pose: LegPose): void {
  const leg = flyer.querySelector<HTMLElement>(selector);
  if (!leg) return;
  leg.style.transform = pose.thigh;
  const shin = leg.querySelector<HTMLElement>('.escape-shin');
  if (shin) shin.style.transform = pose.shin;
  const shoe = leg.querySelector<HTMLElement>('.escape-shoe');
  if (shoe) shoe.style.transform = pose.shoe;
}

export interface LegPose {
  thigh: string;
  shin: string;
  shoe: string;
}

const deg = (n: number): string => `${n.toFixed(1)}deg`;

/**
 * Run cycle (v36, variant A trailing legs, Fabio 2026-12-29): legs always
 * trail behind the direction of travel and never overlap the tile or the
 * letter. Two-segment legs: the thigh swings, the knee bends hard while
 * the leg swings through and extends for reach and push-off, and the shoe
 * rotates toe-up on reach and toe-off at push-off instead of staying flat.
 * `phase` is the stride phase in [0, 1); the two legs run anti-phase.
 * `sideSign` is -1 for leg A, +1 for leg B (splay direction).
 *
 * Local space: legs hang from the trailing edge (bottom for right/left/up,
 * flipped container on top for down), so a positive thigh rotation swings
 * the foot toward +x. For 'left' the swing mirrors so the reach points
 * into the run. For up/down the same cycle becomes a flutter kick along
 * the travel axis: extend outward on push, tuck with a bent knee, toes
 * pointing back away from travel — with zero translate into the tile,
 * which is what made the old down pose cover the letter.
 */
export function runLegPose(dir: Dir, phase: number, sideSign: -1 | 1): LegPose {
  const p = ((phase % 1) + 1) % 1;
  const theta = p * Math.PI * 2;
  const swing = Math.sin(theta); // 1 reach forward, -1 push-off back
  const swingThrough = Math.max(0, Math.cos(theta)); // 1 mid-swing
  if (dir === 'up' || dir === 'down') {
    const extend = Math.max(0, -swing); // push back against travel
    const tuck = swingThrough;
    const thighRot = sideSign * (16 + extend * 18 - tuck * 4);
    const knee = (12 + tuck * 58 + extend * 8) * -sideSign;
    const shoeRot = sideSign * (26 + extend * 36 - tuck * 12);
    return {
      thigh: `translateY(${(extend * 6).toFixed(1)}px) rotate(${deg(thighRot)})`,
      shin: `rotate(${deg(knee)})`,
      shoe: `rotate(${deg(shoeRot)})`,
    };
  }
  const mirror = dir === 'left' ? -1 : 1;
  const thighRot = mirror * swing * 42;
  const knee = mirror * -(14 + swingThrough ** 1.5 * 64);
  const reach = Math.max(0, swing);
  const pushOff = Math.max(0, -swing);
  const shoeRot = mirror * (-24 * reach + 40 * pushOff + 8 * swingThrough);
  return {
    thigh: `rotate(${deg(thighRot)})`,
    shin: `rotate(${deg(knee)})`,
    shoe: `rotate(${deg(shoeRot)})`,
  };
}

/** Back-compat wrapper: vertical pose at a sine stride in [-1, 1]. */
export function verticalLegPose(dir: 'up' | 'down', stride: number): { a: string; b: string } {
  const phase = Math.asin(Math.max(-1, Math.min(1, stride))) / (Math.PI * 2);
  return { a: runLegPose(dir, phase, -1).thigh, b: runLegPose(dir, phase + 0.5, 1).thigh };
}

function spawnDust(layer: HTMLElement, center: Point, tile: Rect, dir: Dir, motion: Point): void {
  const puff = document.createElement('span');
  puff.className = 'escape-dust';
  let x = center.x;
  let y = center.y + tile.height / 2;
  if (dir === 'right') x = center.x - tile.width / 2 - 6;
  else if (dir === 'left') x = center.x + tile.width / 2 + 6;
  else if (dir === 'up') y = center.y + tile.height / 2 + 8;
  else if (dir === 'down') y = center.y - tile.height / 2 - 8;
  else {
    x -= motion.x * (tile.width / 2 + 6);
    y -= motion.y * (tile.height / 2 + 6);
  }
  puff.style.left = `${x}px`;
  puff.style.top = `${y}px`;
  layer.append(puff);
  window.setTimeout(() => puff.remove(), 380);
}

function buildFlyer(options: EscapeFlightOptions, reduced: boolean): HTMLElement {
  const flyer = document.createElement('div');
  flyer.className = 'escape-flyer';
  flyer.dataset.dir = options.dir;
  flyer.dataset.phase = reduced ? 'glide' : 'crouch';
  flyer.dataset.startWidth = String(options.tileRect.width);
  flyer.style.setProperty('--c1', options.colors[0]);
  flyer.style.setProperty('--c2', options.colors[1]);
  const motion = dirVector(options.dir);
  const side = legSideForMotion(motion.x, motion.y);
  const gradId = `escapeGrad${++flightSerial}`;
  const legHtml = (cls: string): string =>
    `<span class="escape-leg ${cls}"><span class="escape-shin"><span class="escape-shoe"></span></span></span>`;
  flyer.innerHTML = tileSvg(options.letter, options.dir, gradId, options.cursive)
    + (reduced
      ? ''
      : '<div class="escape-speed" aria-hidden="true"><span></span><span></span><span></span></div>'
        + `<div class="escape-legs" data-side="${side}" aria-hidden="true">`
        + legHtml('leg-a')
        + legHtml('leg-b')
        + '</div>');
  const start = rectCenter(options.tileRect);
  placeFlyer(flyer, start, options.tileRect, 1, 1, 0);
  return flyer;
}

function tileSvg(letter: string, dir: Dir, gradId: string, cursive = false): string {
  const tx = dir === 'right' ? 32 : dir === 'left' ? 68 : 50;
  const ty = dir === 'up' ? 70 : dir === 'down' ? 34 : 52;
  return `<svg class="escape-svg" viewBox="0 0 100 100" aria-hidden="true">`
    + `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="var(--c1)"/><stop offset="1" stop-color="var(--c2)"/></linearGradient></defs>`
    + `<polygon points="${ARROW_POINTS[dir]}" fill="url(#${gradId})" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`
    + `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="54" font-weight="${cursive ? 400 : 950}"${cursive ? ' font-family="Playwrite ES, cursive"' : ''} fill="#fff">${letter}</text></svg>`;
}
