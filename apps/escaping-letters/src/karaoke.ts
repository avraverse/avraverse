// Listen karaoke: highlight a letter slot only while that letter is spoken.
// Whole-word cues never light a single "?" slot.

export type KaraokeCue = { kind: 'word' } | { kind: 'letter'; index: number };

export interface ListenUtterance {
  text: string;
  cue: KaraokeCue;
}

export function listenSpeechPlan(word: string, spelled: string[]): ListenUtterance[] {
  // Whole word, then each letter, then the whole word again completely:
  // ending on the last letter left kids without hearing the word they built.
  return [
    { text: `${word.toLowerCase()}.`, cue: { kind: 'word' } },
    ...spelled.map((name, index) => ({ text: `${name}.`, cue: { kind: 'letter' as const, index } })),
    { text: `${word.toLowerCase()}.`, cue: { kind: 'word' } },
  ];
}

export function karaokeIndexForCue(cue: KaraokeCue): number | null {
  return cue.kind === 'letter' ? cue.index : null;
}

export function activeWordSlots(root: ParentNode = document): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('.word-group.active-word .slot')];
}

export function setKaraokeSlot(index: number | null, root: ParentNode = document): void {
  for (const [i, slot] of activeWordSlots(root).entries()) {
    slot.classList.toggle('karaoke', index !== null && i === index);
  }
}

export function setWordPulse(on: boolean, root: ParentNode = document): void {
  const picture = 'getElementById' in root
    ? (root as Document).getElementById('picture')
    : root.querySelector('#picture');
  picture?.classList.toggle('word-pulse', on);
  root.querySelector('.word-group.active-word')?.classList.toggle('word-pulse', on);
}

export function setListening(on: boolean, root: ParentNode = document): void {
  root.querySelector('.word-group.active-word')?.classList.toggle('is-listening', on);
}

export function clearKaraoke(root: ParentNode = document): void {
  setKaraokeSlot(null, root);
  setWordPulse(false, root);
  setListening(false, root);
  for (const el of root.querySelectorAll('.karaoke, .word-pulse, .is-listening')) {
    el.classList.remove('karaoke', 'word-pulse', 'is-listening');
  }
}

export function applyKaraokeCue(cue: KaraokeCue, phase: 'start' | 'end', root: ParentNode = document): void {
  if (phase === 'end') {
    setKaraokeSlot(null, root);
    if (cue.kind === 'word') setWordPulse(false, root);
    return;
  }
  if (cue.kind === 'letter') {
    setWordPulse(false, root);
    setKaraokeSlot(cue.index, root);
    return;
  }
  setKaraokeSlot(null, root);
  setWordPulse(true, root);
}

export function createListenGeneration(): {
  next: () => number;
  current: () => number;
  isCurrent: (token: number) => boolean;
  cancel: () => number;
} {
  let gen = 0;
  return {
    next: () => ++gen,
    current: () => gen,
    isCurrent: (token: number) => token === gen,
    cancel: () => ++gen,
  };
}
