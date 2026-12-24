/** Languages with a complete `locales/<lang>.json`. A new one needs its file, its name here and its entry in `index.ts`. */
export const locales = ["en", "es"] as const;

export type Locale = (typeof locales)[number];

/** Each language in its own words, so people can find theirs whatever is on screen. */
export const localeNames: Readonly<Record<Locale, string>> = {
  en: "English",
  es: "Español",
};

const FALLBACK: Locale = "en";

/** Same key in every app, so apps served from one address share the choice. */
const STORAGE_KEY = "avraverse.locale";

type LocaleStorage = Pick<Storage, "getItem" | "setItem">;

const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);

/** The first language in `preferred` ("es-AR", "en-GB"...) that the apps have; English when none is. */
export const matchLocale = (preferred: readonly string[]): Locale => {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split("-")[0];
    if (isLocale(language)) return language;
  }
  return FALLBACK;
};

/** The language to start in: the one chosen in the app or, until then, the device's. */
export const startLocale = (storage: LocaleStorage, preferred: readonly string[]): Locale => {
  try {
    const saved = storage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Storage can be blocked; the device's language still works.
  }
  return matchLocale(preferred);
};

/** Remembers the chosen language on this device. Returns false when it could not be saved. */
export const saveLocale = (storage: LocaleStorage, locale: Locale): boolean => {
  try {
    storage.setItem(STORAGE_KEY, locale);
    return true;
  } catch {
    return false;
  }
};
