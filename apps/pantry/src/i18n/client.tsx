'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createTranslate, type Locale, type Translate } from '.';

const LocaleContext = createContext<Locale>('es');

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** For client components. Server code uses `getTranslate` from `@/i18n/server`. */
export function useTranslate(): Translate {
  const locale = useLocale();
  return useMemo(() => createTranslate(locale), [locale]);
}
