// Slide & Wobble (variant B, Fabio 2026-12-29): viewport overlay escape
// for a tapped letter tile, WITHOUT legs. The tile leans into its travel
// direction, slides ease-in-out along its lane with a ghost trail and a
// gentle wobble, then settles into the question-mark slot with a small
// end bounce. The letter stays upright and readable the whole way.
// Position and tilt are driven by requestAnimationFrame so mobile Safari
// and Android Chrome stay smooth. CSS only paints the clone.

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

export const ESCAPE_TIMING = {
  leanMs: 120,
  slideMs: 560,
  settleMs: 340,
  reducedMs: 240,
  landingPopMs: 340,
} as const;

/** Lean into travel, radians. Small on purpose: the letter stays readable. */
export const LEAN_RAD = 0.1;
export const WOBBLE_PX = 3;
export const WOBBLE_TILT_RAD = 0.035;
export const SLIDE_EXIT_GAP = 12;
/** Ghost copies trailing behind the tile during the slide. */
export const GHOST_COUNT = 3;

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

export function slideExitTopLeft(tile: Rect, board: Rect, dir: Dir, gap = SLIDE_EXIT_GAP): Point {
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

export function glideControlPoint(from: Point, to: Point, board: Rect): Point {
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

/** Lean into the travel direction; vertical slides lean a little less. */
export function slideLean(dir: Dir): number {
  if (dir === 'right') return LEAN_RAD;
  if (dir === 'left') return -LEAN_RAD;
  if (dir === 'down') return LEAN_RAD * 0.6;
  return -LEAN_RAD * 0.6;
}

/** Gentle side-to-side wobble while sliding, perpendicular to travel. */
export function wobbleOffset(dir: Dir, slideElapsedMs: number): Point {
  const t = clamp01(slideElapsedMs / ESCAPE_TIMING.slideMs);
  const sway = Math.sin(t * Math.PI * 4) * WOBBLE_PX * Math.sin(t * Math.PI);
  if (dir === 'up' || dir === 'down') return { x: sway, y: 0 };
  return { x: 0, y: sway };
}

/** Lean plus a breathing wobble tilt; never enough to hide the letter. */
export function slideTilt(dir: Dir, slideElapsedMs: number): number {
  const t = clamp01(slideElapsedMs / ESCAPE_TIMING.slideMs);
  const breathe = Math.sin(t * Math.PI * 4) * WOBBLE_TILT_RAD * Math.sin(t * Math.PI);
  return slideLean(dir) + breathe;
}

/**
 * Ghost trail behind the tile: strongest mid-slide (fastest), gone at the
 * ends. Offsets point opposite travel, in px from the tile centre.
 */
export function ghostTrail(dir: Dir, slideT: number): { offset: Point; opacity: number }[] {
  const t = clamp01(slideT);
  const speed = t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI);
  const motion = dirVector(dir);
  return Array.from({ length: GHOST_COUNT }, (_, i) => {
    const back = (i + 1) * 15 * speed;
    return {
      offset: { x: -motion.x * back, y: -motion.y * back },
      opacity: ([0.3, 0.2, 0.12][i] ?? 0) * speed,
    };
  });
}

export function glideScale(t: number, tileWidth: number, slotWidth: number): number {
  const target = tileWidth > 0 ? slotWidth / tileWidth : 1;
  return 1 + (target - 1) * clamp01(t);
}

/** Small end bounce in the last part of the settle: 1 -> 1.1 -> 1. */
export function settleBounceScale(settleT: number): number {
  const t = clamp01(settleT);
  if (t < 0.65) return 1;
  return 1 + Math.sin(((t - 0.65) / 0.35) * Math.PI) * 0.1;
}

export function escapeDurationMs(reducedMotion: boolean): number {
  if (reducedMotion) return ESCAPE_TIMING.reducedMs;
  return ESCAPE_TIMING.leanMs + ESCAPE_TIMING.slideMs + ESCAPE_TIMING.settleMs;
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
    const exitTopLeft = slideExitTopLeft(options.tileRect, options.boardRect, options.dir);
    const exitCenter = {
      x: exitTopLeft.x + options.tileRect.width / 2,
      y: exitTopLeft.y + options.tileRect.height / 2,
    };
    const slotCenter = rectCenter(options.slotRect);
    const control = glideControlPoint(exitCenter, slotCenter, options.boardRect);
    const motion = dirVector(options.dir);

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
        // Simple glide: no lean, no wobble, no ghost trail.
        const t = easeInOutCubic(elapsed / duration);
        const center = {
          x: startCenter.x + (slotCenter.x - startCenter.x) * t,
          y: startCenter.y + (slotCenter.y - startCenter.y) * t,
        };
        const scale = glideScale(t, options.tileRect.width, options.slotRect.width);
        flyer.dataset.phase = t < 1 ? 'glide' : 'land';
        placeFlyer(flyer, center, options.tileRect, scale, 0);
        if (elapsed >= duration) {
          finish(true);
          return;
        }
        raf = requestAnimationFrame(tick);
        return;
      }

      if (elapsed < ESCAPE_TIMING.leanMs) {
        // Anticipation: pull back a touch and lean into the direction.
        const t = easeOutCubic(elapsed / ESCAPE_TIMING.leanMs);
        flyer.dataset.phase = 'lean';
        const center = {
          x: startCenter.x - motion.x * 4 * t,
          y: startCenter.y - motion.y * 4 * t,
        };
        placeFlyer(flyer, center, options.tileRect, 1 - 0.03 * t, slideLean(options.dir) * t);
        setGhosts(flyer, options.dir, 0);
        raf = requestAnimationFrame(tick);
        return;
      }

      const slideElapsed = elapsed - ESCAPE_TIMING.leanMs;
      if (slideElapsed < ESCAPE_TIMING.slideMs) {
        const rawT = slideElapsed / ESCAPE_TIMING.slideMs;
        const t = easeInOutCubic(rawT);
        const wobble = wobbleOffset(options.dir, slideElapsed);
        const center = {
          x: startCenter.x + (exitCenter.x - startCenter.x) * t + wobble.x,
          y: startCenter.y + (exitCenter.y - startCenter.y) * t + wobble.y,
        };
        flyer.dataset.phase = 'slide';
        placeFlyer(flyer, center, options.tileRect, 1, slideTilt(options.dir, slideElapsed));
        setGhosts(flyer, options.dir, rawT);
        raf = requestAnimationFrame(tick);
        return;
      }

      const settleElapsed = slideElapsed - ESCAPE_TIMING.slideMs;
      const rawT = settleElapsed / ESCAPE_TIMING.settleMs;
      const t = easeInOutCubic(rawT);
      const center = quadraticBezier(exitCenter, control, slotCenter, t);
      const scale = glideScale(t, options.tileRect.width, options.slotRect.width)
        * settleBounceScale(rawT);
      const tilt = slideLean(options.dir) * (1 - t);
      flyer.dataset.phase = rawT < 1 ? 'settle' : 'land';
      placeFlyer(flyer, center, options.tileRect, scale, tilt);
      setGhosts(flyer, options.dir, 1);
      if (settleElapsed >= ESCAPE_TIMING.settleMs) {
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

function placeFlyer(
  flyer: HTMLElement,
  center: Point,
  tile: Rect,
  scale: number,
  tiltRad: number,
): void {
  flyer.style.width = `${tile.width}px`;
  flyer.style.height = `${tile.height}px`;
  flyer.style.left = `${center.x - tile.width / 2}px`;
  flyer.style.top = `${center.y - tile.height / 2}px`;
  flyer.style.transform = `rotate(${tiltRad}rad) scale(${scale})`;
}

function setGhosts(flyer: HTMLElement, dir: Dir, slideT: number): void {
  const ghosts = flyer.querySelectorAll<HTMLElement>('.escape-ghost');
  const trail = ghostTrail(dir, slideT);
  ghosts.forEach((ghost, i) => {
    const step = trail[i];
    if (!step) return;
    ghost.style.transform = `translate(${step.offset.x}px, ${step.offset.y}px)`;
    ghost.style.opacity = String(step.opacity);
  });
}

function buildFlyer(options: EscapeFlightOptions, reduced: boolean): HTMLElement {
  const flyer = document.createElement('div');
  flyer.className = 'escape-flyer';
  flyer.dataset.dir = options.dir;
  flyer.dataset.phase = reduced ? 'glide' : 'lean';
  flyer.dataset.startWidth = String(options.tileRect.width);
  flyer.style.setProperty('--c1', options.colors[0]);
  flyer.style.setProperty('--c2', options.colors[1]);
  const serial = ++flightSerial;
  const ghosts = reduced
    ? ''
    : Array.from({ length: GHOST_COUNT }, (_, i) =>
      `<div class="escape-ghost" aria-hidden="true">${tileSvg(options.letter, options.dir, `escapeGrad${serial}g${i}`, options.cursive)}</div>`,
    ).join('');
  flyer.innerHTML = ghosts + tileSvg(options.letter, options.dir, `escapeGrad${serial}`, options.cursive);
  const start = rectCenter(options.tileRect);
  placeFlyer(flyer, start, options.tileRect, 1, 0);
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
