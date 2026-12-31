import { cookies, headers } from 'next/headers';
import { createTranslate, localeCookie, matchLocale, normalizeLocale, type Locale, type Translate } from '.';

/** The language chosen in the app or, before any choice, the browser's. */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(localeCookie)?.value;
  // A cookie saved before the en-US/en-GB split holds "en": it reads as en-US.
  return normalizeLocale(chosen) ?? matchLocale((await headers()).get('accept-language'));
}

/** For server components, server actions and API routes. Client components use `useTranslate`. */
export async function getTranslate(): Promise<Translate> {
  return createTranslate(await getLocale());
}
