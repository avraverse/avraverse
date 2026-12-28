/** Languages a shared Avraverse profile can store. Same six as the family apps. */
export const profileLanguages = ["es", "en", "it", "fr", "de", "pt"] as const;

export type ProfileLanguage = (typeof profileLanguages)[number];

/** Each language in its own words, so a child can find theirs. */
export const profileLanguageNames: Readonly<Record<ProfileLanguage, string>> = {
  es: "Español",
  en: "English",
  it: "Italiano",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
};

/**
 * Avatar set used by Avraverse Home and the small apps.
 * Escaping Letters already offered these five animals.
 */
export const profileAvatars = ["🦊", "🐰", "🐢", "🦉", "🐼"] as const;

export type ProfileAvatar = (typeof profileAvatars)[number];

export const DEFAULT_AVATAR: ProfileAvatar = "🦊";
export const DEFAULT_LANGUAGE: ProfileLanguage = "en";
export const NICKNAME_MAX_LENGTH = 20;

/** Cookie and localStorage key. Holds only nickname, avatar, language and a saved marker. */
export const PROFILE_STORAGE_KEY = "avraverse.profile";

export const PROFILE_COOKIE_DOMAIN = ".avraverse.app";

export type AvraverseProfile = {
  nickname: string;
  avatar: ProfileAvatar;
  language: ProfileLanguage;
  saved: true;
};

export type ProfileDraft = {
  nickname: string;
  avatar: ProfileAvatar;
  language: ProfileLanguage;
};

type ProfileStorage = Pick<Storage, "getItem" | "setItem">;

export type ProfileIo = {
  hostname: string;
  storage: ProfileStorage;
  readCookieHeader: () => string;
  writeCookie: (cookie: string) => void;
};

const ADJECTIVES: Readonly<Record<ProfileLanguage, readonly string[]>> = {
  es: ["Soleado", "Alegre", "Valiente", "Listo", "Amable", "Veloz", "Suertudo", "Feliz"],
  en: ["Sunny", "Happy", "Brave", "Clever", "Kind", "Swift", "Lucky", "Merry"],
  it: ["Solare", "Allegro", "Coraggioso", "Furbo", "Gentile", "Veloce", "Fortunato", "Felice"],
  fr: ["Joyeux", "Brave", "Malin", "Gentil", "Rapide", "Chanceux", "Doux", "Vif"],
  de: ["Sonnig", "Froh", "Mutig", "Klug", "Lieb", "Flink", "Glücklich", "Sanft"],
  pt: ["Solar", "Alegre", "Valente", "Esperto", "Gentil", "Veloz", "Sortudo", "Feliz"],
};

const ANIMAL_NAMES: Readonly<Record<ProfileLanguage, Readonly<Record<ProfileAvatar, string>>>> = {
  es: { "🦊": "Zorro", "🐰": "Conejo", "🐢": "Tortuga", "🦉": "Búho", "🐼": "Panda" },
  en: { "🦊": "Fox", "🐰": "Bunny", "🐢": "Turtle", "🦉": "Owl", "🐼": "Panda" },
  it: { "🦊": "Volpe", "🐰": "Coniglio", "🐢": "Tartaruga", "🦉": "Gufo", "🐼": "Panda" },
  fr: { "🦊": "Renard", "🐰": "Lapin", "🐢": "Tortue", "🦉": "Hibou", "🐼": "Panda" },
  de: { "🦊": "Fuchs", "🐰": "Hase", "🐢": "Schildkröte", "🦉": "Eule", "🐼": "Panda" },
  pt: { "🦊": "Raposa", "🐰": "Coelho", "🐢": "Tartaruga", "🦉": "Coruja", "🐼": "Panda" },
};

export const isProfileLanguage = (value: unknown): value is ProfileLanguage =>
  profileLanguages.includes(value as ProfileLanguage);

export const isProfileAvatar = (value: unknown): value is ProfileAvatar =>
  profileAvatars.includes(value as ProfileAvatar);

/** True on avraverse.app and every subdomain, where the shared cookie can be set. */
export const isAvraverseHost = (hostname: string): boolean => {
  const host = hostname.trim().toLowerCase();
  return host === "avraverse.app" || host.endsWith(".avraverse.app");
};

/** First supported language in the browser list; English when none match. */
export const matchProfileLanguage = (preferred: readonly string[]): ProfileLanguage => {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split("-")[0];
    if (isProfileLanguage(language)) return language;
  }
  return DEFAULT_LANGUAGE;
};

/** Browser language list, preferring `navigator.languages` then `navigator.language`. */
export const browserLanguages = (
  languages: readonly string[] | undefined,
  language: string | undefined,
): string[] => {
  if (languages && languages.length > 0) return [...languages];
  if (language) return [language];
  return [];
};

export const sanitizeNickname = (value: string): string =>
  value.replace(/\s+/g, " ").trim().slice(0, NICKNAME_MAX_LENGTH);

const pick = <T>(items: readonly T[], random: () => number): T => {
  const index = Math.min(items.length - 1, Math.max(0, Math.floor(random() * items.length)));
  return items[index] as T;
};

/** Playful nickname such as "Sunny Fox", matching the chosen avatar and language. */
export const generateNickname = (
  language: ProfileLanguage,
  avatar: ProfileAvatar = DEFAULT_AVATAR,
  random: () => number = Math.random,
): string => {
  const adjective = pick(ADJECTIVES[language], random);
  const animal = ANIMAL_NAMES[language][avatar];
  return sanitizeNickname(`${adjective} ${animal}`);
};

export const animalName = (language: ProfileLanguage, avatar: ProfileAvatar): string =>
  ANIMAL_NAMES[language][avatar];

const parseProfile = (raw: string | null | undefined): AvraverseProfile | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AvraverseProfile>;
    if (value.saved !== true) return null;
    if (!isProfileAvatar(value.avatar) || !isProfileLanguage(value.language)) return null;
    const nickname = sanitizeNickname(typeof value.nickname === "string" ? value.nickname : "");
    if (!nickname) return null;
    return { nickname, avatar: value.avatar, language: value.language, saved: true };
  } catch {
    return null;
  }
};

const cookieValue = (header: string, name: string): string | null => {
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${name}=`)) continue;
    const encoded = trimmed.slice(name.length + 1);
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  }
  return null;
};

const serialize = (profile: AvraverseProfile): string => JSON.stringify(profile);

const cookieAttributes = (hostname: string): string => {
  const parts = ["Path=/", "SameSite=Lax", "Max-Age=31536000"];
  if (isAvraverseHost(hostname)) {
    parts.push(`Domain=${PROFILE_COOKIE_DOMAIN}`, "Secure");
  }
  return parts.join("; ");
};

const readStorage = (storage: ProfileStorage): AvraverseProfile | null => {
  try {
    return parseProfile(storage.getItem(PROFILE_STORAGE_KEY));
  } catch {
    return null;
  }
};

const writeStorage = (storage: ProfileStorage, profile: AvraverseProfile): void => {
  try {
    storage.setItem(PROFILE_STORAGE_KEY, serialize(profile));
  } catch {
    // Storage can be blocked; the cookie still carries the profile on avraverse.app.
  }
};

const readCookieProfile = (io: ProfileIo): AvraverseProfile | null => {
  if (!isAvraverseHost(io.hostname)) return null;
  try {
    return parseProfile(cookieValue(io.readCookieHeader(), PROFILE_STORAGE_KEY));
  } catch {
    return null;
  }
};

const writeCookieProfile = (io: ProfileIo, profile: AvraverseProfile): void => {
  if (!isAvraverseHost(io.hostname)) return;
  const value = encodeURIComponent(serialize(profile));
  io.writeCookie(`${PROFILE_STORAGE_KEY}=${value}; ${cookieAttributes(io.hostname)}`);
};

/** Default browser IO. Tests pass a fake instead. */
export const browserProfileIo = (): ProfileIo => ({
  hostname: typeof location === "undefined" ? "localhost" : location.hostname,
  storage: {
    getItem: (key) => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      window.localStorage.setItem(key, value);
    },
  },
  readCookieHeader: () => (typeof document === "undefined" ? "" : document.cookie),
  writeCookie: (cookie) => {
    if (typeof document === "undefined") return;
    // Shared across *.avraverse.app; Cookie Store is not available in every WebView.
    document.cookie = cookie;
  },
});

/**
 * Load the shared profile. On avraverse.app the cookie wins, then localStorage.
 * A hit in one store is copied to the other so localhost, previews and offline
 * PWA launches keep working.
 */
export const loadProfile = (io: ProfileIo = browserProfileIo()): AvraverseProfile | null => {
  const fromCookie = readCookieProfile(io);
  const fromStorage = readStorage(io.storage);
  if (fromCookie) {
    writeStorage(io.storage, fromCookie);
    return fromCookie;
  }
  if (!fromStorage) return null;
  writeCookieProfile(io, fromStorage);
  return fromStorage;
};

export const hasSavedProfile = (io: ProfileIo = browserProfileIo()): boolean => loadProfile(io) !== null;

/** Save the non-sensitive profile to localStorage and, on avraverse.app, the shared cookie. */
export const saveProfile = (
  draft: ProfileDraft,
  io: ProfileIo = browserProfileIo(),
): AvraverseProfile => {
  const nickname = sanitizeNickname(draft.nickname) || generateNickname(draft.language, draft.avatar);
  const profile: AvraverseProfile = {
    nickname,
    avatar: isProfileAvatar(draft.avatar) ? draft.avatar : DEFAULT_AVATAR,
    language: isProfileLanguage(draft.language) ? draft.language : DEFAULT_LANGUAGE,
    saved: true,
  };
  writeStorage(io.storage, profile);
  writeCookieProfile(io, profile);
  return profile;
};

/** Starting values for a first visit: generated nickname, default avatar, browser language. */
export const draftFromBrowser = (
  preferred: readonly string[],
  random: () => number = Math.random,
): ProfileDraft => {
  const language = matchProfileLanguage(preferred);
  const avatar = DEFAULT_AVATAR;
  return { nickname: generateNickname(language, avatar, random), avatar, language };
};
