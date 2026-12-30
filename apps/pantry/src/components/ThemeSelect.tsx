'use client';

import { useEffect, useId, useState } from 'react';
import { useTranslate } from '@/i18n/client';

export const themeStorageKey = 'avraverse.theme';
export type ThemeChoice = 'auto' | 'light' | 'dark';

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): 'light' | 'dark' {
  if (choice === 'auto') return systemDark ? 'dark' : 'light';
  return choice;
}

function readChoice(): ThemeChoice {
  try {
    const saved = window.localStorage.getItem(themeStorageKey);
    return saved === 'light' || saved === 'dark' ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

function apply(choice: ThemeChoice) {
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = resolveTheme(choice, systemDark);
}

/** Automático follows the phone; Claro/Oscuro pin the choice on this device. */
export default function ThemeSelect() {
  const id = useId();
  const t = useTranslate();
  const [choice, setChoice] = useState<ThemeChoice>('auto');

  useEffect(() => {
    const saved = readChoice();
    setChoice(saved);
    apply(saved);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (readChoice() === 'auto') apply('auto');
    };
    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, []);

  function change(next: ThemeChoice) {
    setChoice(next);
    try {
      if (next === 'auto') window.localStorage.removeItem(themeStorageKey);
      else window.localStorage.setItem(themeStorageKey, next);
    } catch {
      /* private mode: the choice still applies for this visit */
    }
    apply(next);
  }

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-[var(--color-brand)]">
      <label htmlFor={id}>{t('Tema')}</label>
      <select
        id={id}
        value={choice}
        onChange={(e) => change(e.target.value as ThemeChoice)}
        className="min-h-[44px] flex-1 rounded-lg border border-[var(--color-brand)] bg-white px-2 py-1.5"
      >
        <option value="auto">{t('Automático')}</option>
        <option value="light">{t('Claro')}</option>
        <option value="dark">{t('Oscuro')}</option>
      </select>
    </div>
  );
}
