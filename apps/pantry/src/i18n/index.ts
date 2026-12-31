import de from './locales/de.json';
import en from './locales/en.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import pt from './locales/pt.json';

/**
 * Texts are written in Spanish in the code, and that Spanish text is the key of its translation.
 * `MessageKey` makes a text without a translation a type error.
 */
export type MessageKey = keyof typeof en;
export type Values = Record<string, string | number>;
export type Translate = (text: MessageKey, values?: Values) => string;

export const locales = ['en', 'es', 'it', 'fr', 'de', 'pt'] as const;
export type Locale = (typeof locales)[number];

/** Used when the browser asks for none of our languages. */
export const defaultLocale: Locale = 'en';

export const localeNames: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
  it: 'Italiano',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
};

/** The cookie that keeps the choice. The other Avraverse apps use the same name in local storage. */
export const localeCookie = 'avraverse.locale';

/** For dates and months. British English keeps the day before the month, as in Spanish. */
export const dateLocales: Record<Locale, string> = {
  en: 'en-GB',
  es: 'es-ES',
  it: 'it-IT',
  fr: 'fr-FR',
  de: 'de-DE',
  pt: 'pt-PT',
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
      return { language: tag.split('-')[0], quality: quality ? Number(quality.trim().slice(2)) : 1 };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality);

  return wanted.map(({ language }) => language).find(isLocale) ?? defaultLocale;
}

const messages: Record<Exclude<Locale, 'es'>, Record<MessageKey, string>> = { en, it, fr, de, pt };

export function createTranslate(locale: Locale): Translate {
  return (text, values = {}) => {
    const message: string = locale === 'es' ? text : messages[locale][text];
    return message.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      name in values ? String(values[name]) : placeholder,
    );
  };
}
