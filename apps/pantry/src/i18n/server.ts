import { cookies, headers } from 'next/headers';
import { createTranslate, isLocale, localeCookie, matchLocale, type Locale, type Translate } from '.';

/** The language chosen in the app or, before any choice, the browser's. */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(localeCookie)?.value;
  return isLocale(chosen) ? chosen : matchLocale((await headers()).get('accept-language'));
}

/** For server components, server actions and API routes. Client components use `useTranslate`. */
export async function getTranslate(): Promise<Translate> {
  return createTranslate(await getLocale());
}
