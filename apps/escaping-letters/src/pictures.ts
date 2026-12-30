// Word pictures: emoji by default, custom drawings where emoji are symbols
// kids cannot name (Fabio v48: Venus was ♀, Mars a red dot). Solar words
// now draw real planets: coloured sphere, bands, rings, craters.
export const SEAGULL_PICTURE = 'svg:seagull';

const svg = (body: string) =>
  `<svg class="pic-svg" style="width:1em;height:1em;display:block" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${body}</svg>`;

export const SEAGULL_SVG = svg(
  `<path d="M8 34c10-14 24-18 34-10 4-10 14-14 22-10-9 3-13 9-13 16 7 2 11 7 13 13-11-5-22-4-31 2-9 6-21 4-25-11z" fill="#f8fafc" stroke="#334155" stroke-width="2.5" stroke-linejoin="round"/><circle cx="22" cy="30" r="2.4" fill="#0f172a"/><path d="M14 32l-9 3 9 4z" fill="#facc15"/><path d="M28 48v8M38 48v8" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>`,
);

const planet = (base: string, band: string, extra = '') =>
  svg(
    `<circle cx="32" cy="32" r="21" fill="${base}"/><path d="M13 26c12 6 26 6 38 0-2-5-6-9-11-12-9 5-18 5-27 0-5 3-9 7-11 12z" fill="${band}" opacity=".65"/><path d="M12 40c13 6 27 6 40 0-3 6-8 10-14 12-8-4-16-4-24 0-6-2-11-6-14-12z" fill="${band}" opacity=".45"/><ellipse cx="24" cy="22" rx="7" ry="4" fill="#fff" opacity=".35"/>${extra}`,
  );

const PLANETS: Record<string, string> = {
  // Mercury: grey cratered sphere (was ☿)
  '☿️': planet('#9ca3af', '#6b7280', '<circle cx="26" cy="34" r="4" fill="#6b7280"/><circle cx="40" cy="26" r="3" fill="#6b7280"/><circle cx="38" cy="42" r="2.5" fill="#6b7280"/>'),
  // Venus: cream/yellow swirled sphere (was ♀)
  '♀️': planet('#fbbf24', '#f59e0b', '<path d="M16 34c10-6 22-6 32 0" stroke="#fff7ed" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>'),
  // Mars: red sphere, polar cap, dark patches (was 🔴)
  '🔴': planet('#dc2626', '#991b1b', '<ellipse cx="32" cy="13" rx="8" ry="3.5" fill="#fff"/><circle cx="24" cy="38" r="5" fill="#7f1d1d" opacity=".6"/><circle cx="42" cy="30" r="3.5" fill="#7f1d1d" opacity=".6"/>'),
  // Jupiter: banded sphere + great red spot (was 🟠)
  '🟠': planet('#fde68a', '#d97706', '<ellipse cx="40" cy="38" rx="7" ry="4.5" fill="#dc2626"/>'),
  // Saturn / generic planet: ringed sphere
  '🪐': svg('<ellipse cx="32" cy="36" rx="29" ry="9" fill="none" stroke="#f59e0b" stroke-width="5"/><circle cx="32" cy="30" r="17" fill="#fcd34d"/><path d="M17 26c10 5 20 5 30 0-2-4-5-7-9-9-7 4-14 4-21 0-4 2-7 5-9 9z" fill="#d97706" opacity=".55"/><path d="M4 38c16 8 40 8 56 0" fill="none" stroke="#b45309" stroke-width="3"/>'),
  // Earth: blue sphere, green continents, clouds
  '🌍': planet('#2563eb', '#1d4ed8', '<path d="M20 22c6-4 12 0 10 6-2 5-9 5-12 1-2-3-1-5 2-7zM38 36c7-2 11 3 8 8-3 4-10 3-12-1-1-4 1-6 4-7z" fill="#22c55e"/><path d="M18 44c8-3 16-3 24 0" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".8"/>'),
  '🌎': '', '🌏': '',
  // Uranus / Neptune (Batch A): teal / deep blue, faint ring / storms
  'svg:uranus': planet('#67e8f9', '#0891b2', '<ellipse cx="32" cy="32" rx="28" ry="8" fill="none" stroke="#a5f3fc" stroke-width="3" transform="rotate(-18 32 32)"/>'),
  'svg:neptune': planet('#1d4ed8', '#172554', '<path d="M16 30c10-5 22-5 32 0M20 42c8-4 16-4 24 0" stroke="#bfdbfe" stroke-width="3.5" fill="none" stroke-linecap="round"/>'),
  // Sun, Moon, star, comet: drawn, not symbols
  '☀️': svg('<g stroke="#f59e0b" stroke-width="4" stroke-linecap="round"><path d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M52 12l-6 6M18 46l-6 6"/></g><circle cx="32" cy="32" r="15" fill="#facc15" stroke="#f59e0b" stroke-width="3"/>'),
  '🌙': svg('<path d="M44 6a26 26 0 1 0 14 38A30 30 0 0 1 44 6z" fill="#fde68a" stroke="#f59e0b" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="34" r="4" fill="#f59e0b" opacity=".5"/><circle cx="30" cy="46" r="3" fill="#f59e0b" opacity=".5"/>'),
  '⭐': svg('<path d="M32 5l8 17 18 2-13 13 3 18-16-9-16 9 3-18L6 24l18-2z" fill="#facc15" stroke="#d97706" stroke-width="3" stroke-linejoin="round"/>'),
  '☄️': svg('<circle cx="44" cy="42" r="11" fill="#e0f2fe" stroke="#38bdf8" stroke-width="3"/><path d="M38 34L8 10M44 30L20 6M34 40L6 28" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>'),
  '🕳️': svg('<ellipse cx="32" cy="34" rx="28" ry="10" fill="none" stroke="#f59e0b" stroke-width="5"/><circle cx="32" cy="32" r="14" fill="#020617"/><ellipse cx="32" cy="38" rx="28" ry="10" fill="none" stroke="#db2777" stroke-width="3"/>'),
  'svg:orbit': svg('<circle cx="32" cy="32" r="12" fill="#38bdf8"/><ellipse cx="32" cy="32" rx="28" ry="11" fill="none" stroke="#facc15" stroke-width="3.5" transform="rotate(-20 32 32)"/><circle cx="55" cy="20" r="4.5" fill="#f8fafc" stroke="#334155" stroke-width="2"/>'),
  'svg:space': svg('<rect x="4" y="4" width="56" height="56" rx="14" fill="#111827"/><g fill="#fff"><circle cx="18" cy="18" r="2.5"/><circle cx="44" cy="14" r="2"/><circle cx="52" cy="34" r="2.5"/><circle cx="24" cy="46" r="2"/><circle cx="40" cy="50" r="1.7"/></g><path d="M32 18l3 8 8 1-6 6 2 9-7-5-7 5 2-9-6-6 8-1z" fill="#facc15"/>'),
  '🌌': svg('<path d="M8 46c14-22 34-32 48-34-6 16-20 32-40 40z" fill="#312e81"/><g fill="#fff"><circle cx="24" cy="36" r="2.5"/><circle cx="36" cy="28" r="2"/><circle cx="46" cy="20" r="2.5"/><circle cx="30" cy="44" r="1.8"/><circle cx="52" cy="34" r="1.8"/></g><ellipse cx="32" cy="34" rx="24" ry="8" fill="none" stroke="#a5b4fc" stroke-width="3" transform="rotate(-24 32 34)"/>'),
};
PLANETS['🌎'] = PLANETS['🌍'] ?? '';
PLANETS['🌏'] = PLANETS['🌍'] ?? '';

const PICTURES: Record<string, string> = {
  [SEAGULL_PICTURE]: SEAGULL_SVG,
  seagull: SEAGULL_SVG,
  ...PLANETS,
};

export function pictureMarkup(picture: string): string {
  return PICTURES[picture] ?? picture;
}

export function setPicture(el: HTMLElement | null, picture: string): void {
  if (!el) return;
  const markup = pictureMarkup(picture);
  if (markup === picture) el.textContent = picture;
  else el.innerHTML = markup;
}
