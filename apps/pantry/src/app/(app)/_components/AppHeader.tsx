'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import NotificationPermission from '@/components/NotificationPermission';
import LanguageSelect from '@/components/LanguageSelect';
import ThemeSelect from '@/components/ThemeSelect';
import BetaSocials from '@/components/BetaSocials';
import LogoutButton from './LogoutButton';
import { useTranslate } from '@/i18n/client';

interface Props {
  isHelper?: boolean;
  /** False for someone who only helps with the cleaning. */
  hasMenu?: boolean;
}

/** A helper sees only the links to the shared screens, and gets no notifications. */
export default function AppHeader({ isHelper = false, hasMenu = true }: Props) {
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="mb-6 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {pathname !== '/' && (
          <button
            aria-label={t('Volver')}
            onClick={() => router.back()}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-brand)] text-[var(--color-brand)]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}
        <div>
          <a
            href="https://avraverse.app"
            aria-label={t('Ir a Avraverse')}
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[var(--color-brand)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/avraverse-logo.svg" alt="" width={18} height={18} className="rounded" />
            Avraverse
          </a>
          <h1 className="text-3xl font-extrabold leading-tight text-[var(--color-brand)]">
            <Link href="/">Family Pantry</Link>
          </h1>
        </div>
      </div>

      <button
        aria-label={open ? t('Cerrar menú') : t('Abrir menú')}
        aria-expanded={open}
        aria-controls="app-menu"
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-brand)] text-[var(--color-brand)]"
      >
        {open ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        )}
      </button>

      {open && (
        <div
          id="app-menu"
          className="absolute right-0 top-[72px] z-50 w-fit min-w-max rounded-xl border border-[var(--color-brand)]/20 bg-white px-5 py-3 shadow-lg"
        >
          <nav className="flex flex-col gap-1">
            <NavLinks isHelper={isHelper} hasMenu={hasMenu} onClick={() => setOpen(false)} />
            <hr className="my-1 border-[var(--color-brand)]/20" />
            <LanguageSelect />
            <ThemeSelect />
            {!isHelper && <NotificationPermission />}
            <LogoutButton />
            <BetaSocials variant="menu" />
          </nav>
        </div>
      )}
    </div>
  );
}

function NavLinks({ isHelper, hasMenu, onClick }: Required<Props> & { onClick?: () => void }) {
  const t = useTranslate();
  const linkClass =
    'flex items-center gap-2 rounded-lg border border-[var(--color-brand)] px-3 py-2 text-sm font-semibold text-[var(--color-brand)] md:py-1.5';

  return (
    <>
      {!isHelper && (
        <>
          <Link href="/budget" className={linkClass} onClick={onClick}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            <span>{t('Presupuesto')}</span>
          </Link>
          <Link href="/money" className={linkClass} onClick={onClick}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v10M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.1 0 1.3-1.3 2.2-3 2.2-1.3 0-2.4-.5-3-1.5" />
            </svg>
            <span>{t('Dinero de casa')}</span>
          </Link>
          <Link href="/stats" className={linkClass} onClick={onClick}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            <span>{t('Stats')}</span>
          </Link>
        </>
      )}
      <Link href="/shopping-list" className={linkClass} onClick={onClick}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <polyline points="9 11 12 14 22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
        <span>{t('Lista compra')}</span>
      </Link>
      {hasMenu && (
        <Link href="/menu" className={linkClass} onClick={onClick}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
            <path d="M6 3v7a3 3 0 0 0 6 0V3M9 3v18M18 3c-2 2-3 4-3 7v3h3zM18 13v8" />
          </svg>
          <span>{t('Menú')}</span>
        </Link>
      )}
      {hasMenu && !isHelper && (
        <Link href="/recipes/generate" className={linkClass} onClick={onClick}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
          </svg>
          <span>{t('Generar receta con lo que tengo')}</span>
        </Link>
      )}
      <Link href="/people" className={linkClass} onClick={onClick}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <circle cx="9" cy="8" r="4" />
          <path d="M2 21a7 7 0 0 1 14 0" />
          <path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-5-6.7" />
        </svg>
        <span>{t('Personas')}</span>
      </Link>
    </>
  );
}

