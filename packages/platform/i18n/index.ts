import en from "./locales/en.json";
import es from "./locales/es.json";
import type { Locale } from "./locale";

export { type Locale, localeNames, locales, matchLocale, saveLocale, startLocale } from "./locale";

type Messages = { readonly [key: string]: string | Messages };
type Params = Readonly<Record<string, string | number>>;

const messages: Readonly<Record<Locale, Messages>> = { en, es };

let current: Locale = "en";

/** Chooses the language of every later `t(...)`. Call it once, before anything is shown. */
export const setLocale = (locale: Locale): void => {
  current = locale;
};

export const getLocale = (): Locale => current;

const lookup = (locale: Locale, key: string): string => {
  let node: string | Messages | undefined = messages[locale];
  for (const part of key.split(".")) {
    node = typeof node === "object" ? node[part] : undefined;
  }
  if (typeof node !== "string") throw new Error(`Missing translation (${locale}): ${key}`);
  return node;
};

/** Like `t`, in a given language instead of the current one. */
export const textIn = (locale: Locale, key: string, params: Params = {}): string =>
  lookup(locale, key).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );

/** Translated text for `key` (e.g. "myDay.progress"), with `{name}` placeholders filled from `params`. */
export const t = (key: string, params: Params = {}): string => textIn(current, key, params);
