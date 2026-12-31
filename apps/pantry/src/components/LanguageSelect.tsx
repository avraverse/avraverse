'use client';

import { useEffect, useRef, useState } from 'react';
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

/**
 * In-app bottom sheet, never a native <select> popup: Android clips those
 * below the fold with no visible scroll, hiding the last languages (ko/ja).
 * Same .avra-lang-* pattern as packages/platform parts.css; keep in sync.
 */
export default function LanguageSelect() {
  const locale = useLocale();
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    selectedRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open ]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-[var(--color-brand)]">
      <span>{t('Idioma')}</span>
      <button
        ref={triggerRef}
        type="button"
        value={locale}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t('Idioma')}: ${localeNames[locale]}`}
        onClick={() => setOpen(true)}
        className="avra-lang-trigger min-h-[44px] flex-1 rounded-lg border border-[var(--color-brand)] bg-white px-2 py-1.5"
      >
        <span lang={locale}>{localeNames[locale]}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div
          className="avra-lang-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <section className="avra-lang-sheet" role="dialog" aria-modal="true" aria-label={t('Idioma')}>
            <div className="avra-lang-handle" aria-hidden="true" />
            <p className="avra-lang-title">{t('Idioma')}</p>
            <div className="avra-lang-list" role="listbox" aria-label={t('Idioma')}>
              {locales.map((option) => (
                <button
                  key={option}
                  ref={option === locale ? selectedRef : undefined}
                  type="button"
                  lang={option}
                  role="option"
                  aria-selected={option === locale}
                  data-value={option}
                  className="avra-lang-option"
                  onClick={() => {
                    setOpen(false);
                    void changeLanguage(option);
                  }}
                >
                  <span>{localeNames[option]}</span>
                  <span className="avra-lang-check" aria-hidden="true">
                    {option === locale ? '✓' : ''}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      <style>{`
        .avra-lang-trigger{display:inline-flex;align-items:center;justify-content:space-between;gap:.5rem;cursor:pointer;font:inherit;color:inherit}
        .avra-lang-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center;background:rgb(0 0 0/.45)}
        .avra-lang-sheet{display:flex;flex-direction:column;width:min(100%,28rem);max-height:min(80dvh,36rem);padding:.5rem 1rem calc(.75rem + env(safe-area-inset-bottom,0px));border-radius:1.25rem 1.25rem 0 0;background:#fff;color:#111;box-shadow:0 -.5rem 2rem rgb(0 0 0/.3)}
        .avra-lang-handle{width:2.75rem;height:.3rem;margin:.25rem auto .5rem;border-radius:999px;background:currentColor;opacity:.35}
        .avra-lang-title{margin:0 0 .5rem;font-weight:700;text-align:center}
        .avra-lang-list{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:thin;padding-bottom:env(safe-area-inset-bottom,0px)}
        .avra-lang-list::-webkit-scrollbar{width:6px}
        .avra-lang-list::-webkit-scrollbar-thumb{border-radius:999px;background:rgb(127 127 127/.6)}
        .avra-lang-option{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:52px;padding:.6rem .8rem;border:0;border-bottom:1px solid rgb(127 127 127/.25);background:transparent;color:inherit;font:inherit;font-size:1.05rem;text-align:start;cursor:pointer}
        .avra-lang-option[aria-selected="true"]{font-weight:700}
        .avra-lang-check{min-width:1.5rem;text-align:center}
      `}</style>
    </div>
  );
}
