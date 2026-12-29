/** @vitest-environment happy-dom */
import { beforeEach, expect, test } from 'vitest';
import {
  applyKaraokeCue,
  clearKaraoke,
  createListenGeneration,
  karaokeIndexForCue,
  listenSpeechPlan,
  setKaraokeSlot,
  setListening,
} from './karaoke';

function mountSlots(count: number): HTMLElement[] {
  document.body.innerHTML = `<div id="picture">🏠</div><div class="word-group active-word">${
    Array.from({ length: count }, () => '<span class="slot">?</span>').join('')
  }</div>`;
  return [...document.querySelectorAll<HTMLElement>('.slot')];
}

beforeEach(() => {
  document.body.innerHTML = '';
});

test('casa listen plan speaks the whole word, each letter, then the whole word completely again', () => {
  const plan = listenSpeechPlan('casa', ['ce', 'a', 'ese', 'a']);
  expect(plan.map(item => item.text)).toEqual(['casa.', 'ce.', 'a.', 'ese.', 'a.', 'casa.']);
  expect(plan.map(item => karaokeIndexForCue(item.cue))).toEqual([null, 0, 1, 2, 3, null]);
  expect(plan.filter(item => item.cue.kind === 'word')).toHaveLength(2);
  expect(plan.at(-1)?.cue).toEqual({ kind: 'word' });
});

test('the opening whole-word cue never highlights a question-mark slot', () => {
  const slots = mountSlots(4);
  applyKaraokeCue({ kind: 'word' }, 'start');
  expect(slots.every(slot => !slot.classList.contains('karaoke'))).toBe(true);
  expect(document.getElementById('picture')?.classList.contains('word-pulse')).toBe(true);

  applyKaraokeCue({ kind: 'word' }, 'end');
  expect(slots.every(slot => !slot.classList.contains('karaoke'))).toBe(true);

  applyKaraokeCue({ kind: 'letter', index: 0 }, 'start');
  expect(slots.map(slot => slot.classList.contains('karaoke'))).toEqual([true, false, false, false]);
  expect(document.getElementById('picture')?.classList.contains('word-pulse')).toBe(false);

  applyKaraokeCue({ kind: 'letter', index: 0 }, 'end');
  expect(slots.every(slot => !slot.classList.contains('karaoke'))).toBe(true);

  applyKaraokeCue({ kind: 'letter', index: 1 }, 'start');
  expect(slots.map(slot => slot.classList.contains('karaoke'))).toEqual([false, true, false, false]);

  applyKaraokeCue({ kind: 'letter', index: 1 }, 'end');
  expect(slots.every(slot => !slot.classList.contains('karaoke'))).toBe(true);
});

test('setKaraokeSlot lights only the requested active-word slot and clears with null', () => {
  const slots = mountSlots(4);
  setKaraokeSlot(2);
  expect(slots.map(slot => slot.classList.contains('karaoke'))).toEqual([false, false, true, false]);
  setKaraokeSlot(null);
  expect(slots.every(slot => !slot.classList.contains('karaoke'))).toBe(true);
});

test('Listen marks the active word as listening so the orange slot can sit still', () => {
  mountSlots(4);
  const group = document.querySelector('.word-group.active-word');
  group?.querySelector('.slot')?.classList.add('current');
  setListening(true);
  expect(group?.classList.contains('is-listening')).toBe(true);
  applyKaraokeCue({ kind: 'letter', index: 0 }, 'start');
  expect(group?.querySelector('.slot.current')?.classList.contains('karaoke')).toBe(true);
  applyKaraokeCue({ kind: 'letter', index: 0 }, 'end');
  expect(group?.querySelector('.slot')?.classList.contains('karaoke')).toBe(false);
  clearKaraoke();
  expect(group?.classList.contains('is-listening')).toBe(false);
});

test('cancelling a listen generation ignores stale karaoke callbacks', () => {
  const slots = mountSlots(4);
  const listen = createListenGeneration();
  const first = listen.next();
  applyKaraokeCue({ kind: 'letter', index: 0 }, 'start');
  expect(slots[0]?.classList.contains('karaoke')).toBe(true);

  listen.cancel();
  clearKaraoke();
  expect(slots.every(slot => !slot.classList.contains('karaoke'))).toBe(true);

  const second = listen.next();
  applyKaraokeCue({ kind: 'letter', index: 1 }, 'start');
  if (listen.isCurrent(first)) applyKaraokeCue({ kind: 'letter', index: 0 }, 'start');
  expect(listen.isCurrent(second)).toBe(true);
  expect(slots.map(slot => slot.classList.contains('karaoke'))).toEqual([false, true, false, false]);
});
