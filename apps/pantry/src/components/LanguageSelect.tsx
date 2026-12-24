'use client';

import { useId } from 'react';
import { localeCookie, localeNames, locales } from '@/i18n';
import { useLocale, useTranslate } from '@/i18n/client';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The service worker keeps screens it already loaded, which are still in the old language. */
async function forgetLoadedScreens() {
  if (!('caches' in window)) return;
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    const screens = (await cache.keys()).filter((request) => new URL(request.url).searchParams.has('_rsc'));
    await Promise.all(screens.map((request) => cache.delete(request)));
  }
}

async function changeLanguage(locale: string) {
  document.cookie = `${localeCookie}=${locale}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  await forgetLoadedScreens().catch(() => {});
  window.location.reload();
}

export default function LanguageSelect() {
  const id = useId();
  const locale = useLocale();
  const t = useTranslate();

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-[var(--color-brand)]">
      <label htmlFor={id}>{t('Idioma')}</label>
      <select
        id={id}
        value={locale}
        onChange={(e) => void changeLanguage(e.target.value)}
        className="min-h-[44px] flex-1 rounded-lg border border-[var(--color-brand)] bg-white px-2 py-1.5"
      >
        {locales.map((option) => (
          <option key={option} value={option} lang={option}>
            {localeNames[option]}
          </option>
        ))}
      </select>
    </div>
  );
}
