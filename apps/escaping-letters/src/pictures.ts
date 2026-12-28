// Word pictures: emoji by default, plus a few custom drawings kids can name.
export const SEAGULL_PICTURE = 'svg:seagull';

export const SEAGULL_SVG = `<svg class="pic-svg pic-seagull" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <ellipse cx="30" cy="50" rx="16" ry="4" fill="#dbeafe" opacity=".7"/>
  <path d="M10 30c8-10 18-12 26-6 3-8 12-12 22-8-8 2-12 8-12 14 8 1 14 6 16 12-10-4-18-3-24 2-8 6-20 6-28-2-4-4-4-8 0-12z" fill="#f8fafc" stroke="#334155" stroke-width="2" stroke-linejoin="round"/>
  <path d="M34 26c8-12 20-16 28-10-10 2-16 8-18 16-4-2-8-4-10-6z" fill="#94a3b8" stroke="#334155" stroke-width="2" stroke-linejoin="round"/>
  <path d="M50 18c4 1 8 4 10 8-6-1-10 0-14 3 1-4 2-8 4-11z" fill="#1e293b"/>
  <circle cx="20" cy="28" r="2.2" fill="#0f172a"/>
  <path d="M12 30l-8 3 8 3z" fill="#facc15" stroke="#ca8a04" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M26 46v8M34 46v8" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M22 54h8M30 54h8" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>
</svg>`;

const PICTURES: Record<string, string> = {
  [SEAGULL_PICTURE]: SEAGULL_SVG,
  seagull: SEAGULL_SVG,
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
