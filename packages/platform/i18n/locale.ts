/**
 * The one shared language registry for every Avraverse app (Fabio): the same
 * nine locales, in this order, everywhere. `en-US` is the default/public
 * English; `en-GB` is its spelling/date variant. A new locale needs its name
 * here, a complete `locales/<locale>.json` and its entry in `index.ts`; the
 * profile languages and Pantry derive from this list, so they cannot drift.
 */
export const locales = ["en-US", "en-GB", "es", "it", "fr", "de", "pt", "ko", "ja"] as const;

export type Locale = (typeof locales)[number];

/** Each language in its own words, so people can find theirs whatever is on screen. */
export const localeNames: Readonly<Record<Locale, string>> = {
  "en-US": "English (US)",
  "en-GB": "English (UK)",
  es: "Español",
  it: "Italiano",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  ko: "한국어",
  ja: "日本語",
};

const FALLBACK: Locale = "en-US";

/** Same key in every app, so apps served from one address share the choice. */
const STORAGE_KEY = "avraverse.locale";

type LocaleStorage = Pick<Storage, "getItem" | "setItem">;

const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);

/**
 * A stored/chosen value as a current locale. The legacy bare `"en"` (stored
 * before the en-US/en-GB split) migrates to `"en-US"`, the default English.
 */
export const normalizeLocale = (value: unknown): Locale | undefined =>
  value === "en" ? "en-US" : isLocale(value) ? value : undefined;

/**
 * The first language in `preferred` ("es-AR", "en-GB"...) that the apps have;
 * US English when none is. British English must be asked for as `en-GB`;
 * every other `en-*` (and bare `en`) is `en-US`.
 */
export const matchLocale = (preferred: readonly string[]): Locale => {
  for (const tag of preferred) {
    const normalized = tag.trim().toLowerCase();
    if (normalized === "en-gb" || normalized.startsWith("en-gb-")) return "en-GB";
    const language = normalized.split("-")[0];
    if (language === "en") return "en-US";
    if (isLocale(language)) return language;
  }
  return FALLBACK;
};

/** The language explicitly chosen in an app, if any. This beats profile/device defaults. */
export const savedLocale = (storage: LocaleStorage): Locale | undefined => {
  try {
    return normalizeLocale(storage.getItem(STORAGE_KEY));
  } catch {
    return undefined;
  }
};

/** The language to start in: the one chosen in the app or, until then, the device's. */
export const startLocale = (storage: LocaleStorage, preferred: readonly string[]): Locale =>
  savedLocale(storage) ?? matchLocale(preferred);

/** Remembers the chosen language on this device. Returns false when it could not be saved. */
export const saveLocale = (storage: LocaleStorage, locale: Locale): boolean => {
  try {
    storage.setItem(STORAGE_KEY, locale);
    return true;
  } catch {
    return false;
  }
};
