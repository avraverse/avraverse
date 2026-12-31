import { localeNames, locales, normalizeLocale, type Locale } from '@avraverse/platform/i18n/locale';
import de from './locales/de.json';
import enGB from './locales/en-GB.json';
import enUS from './locales/en-US.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import pt from './locales/pt.json';

export { localeNames, locales, normalizeLocale, type Locale };

/**
 * Texts are written in Spanish in the code, and that Spanish text is the key of its translation.
 * `MessageKey` makes a text without a translation a type error.
 */
export type MessageKey = keyof typeof enUS;
export type Values = Record<string, string | number>;
export type Translate = (text: MessageKey, values?: Values) => string;

/**
 * The languages are the one shared Avraverse registry
 * (`packages/platform/i18n/locale.ts`, re-exported above): the same nine, in
 * the same order, with the same native names as every other app. Only the
 * translated texts below are Pantry's own.
 */

/** Used when the browser asks for none of our languages. */
export const defaultLocale: Locale = 'en-US';

/** The cookie that keeps the choice. The other Avraverse apps use the same name in local storage. */
export const localeCookie = 'avraverse.locale';

/** For dates and months: en-US writes month/day, en-GB day/month. */
export const dateLocales: Record<Locale, string> = {
  'en-US': 'en-US',
  'en-GB': 'en-GB',
  es: 'es-ES',
  it: 'it-IT',
  fr: 'fr-FR',
  de: 'de-DE',
  pt: 'pt-PT',
  ko: 'ko-KR',
  ja: 'ja-JP',
};

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale);
}

/** Picks the first language we have from an Accept-Language header, such as `es-AR,es;q=0.9,en;q=0.8`. */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  const wanted = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(';');
      const quality = params.find((param) => param.trim().startsWith('q='));
      // British English must be asked for as en-GB; any other en-* is en-US.
      const language =
        tag === 'en-gb' || tag.startsWith('en-gb-')
          ? 'en-GB'
          : tag.split('-')[0] === 'en'
            ? 'en-US'
            : tag.split('-')[0];
      return { language, quality: quality ? Number(quality.trim().slice(2)) : 1 };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality);

  return wanted.map(({ language }) => language).find(isLocale) ?? defaultLocale;
}

const messages: Record<Exclude<Locale, 'es'>, Record<MessageKey, string>> = {
  'en-US': enUS,
  'en-GB': enGB,
  it,
  fr,
  de,
  pt,
  ko,
  ja,
};

export function createTranslate(locale: Locale): Translate {
  return (text, values = {}) => {
    const message: string = locale === 'es' ? text : messages[locale][text];
    return message.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      name in values ? String(values[name]) : placeholder,
    );
  };
}
