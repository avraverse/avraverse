// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import {
  PROFILE_COOKIE_DOMAIN,
  PROFILE_STORAGE_KEY,
  browserLanguages,
  draftFromBrowser,
  generateNickname,
  hasSavedProfile,
  isAvraverseHost,
  loadProfile,
  matchProfileLanguage,
  profileLanguageNames,
  profileLanguages,
  type ProfileIo,
  saveProfile,
} from "./index";

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
};

const fakeIo = (options: {
  hostname?: string;
  storage?: ReturnType<typeof memoryStorage>;
  cookie?: string;
}): ProfileIo & { cookies: string[]; storage: ReturnType<typeof memoryStorage> } => {
  const storage = options.storage ?? memoryStorage();
  const cookies: string[] = [];
  let cookieHeader = options.cookie ?? "";
  return {
    hostname: options.hostname ?? "localhost",
    storage,
    cookies,
    readCookieHeader: () => cookieHeader,
    writeCookie: (cookie) => {
      cookies.push(cookie);
      const pair = cookie.split(";")[0] ?? "";
      cookieHeader = pair;
    },
  };
};

describe("shared profile language", () => {
  it.each([
    [["es-AR", "en"], "es"],
    [["it-IT"], "it"],
    [["fr-CA", "en"], "fr"],
    [["de"], "de"],
    [["pt-BR"], "pt"],
    [["en-GB"], "en-GB"],
    [["en-AU"], "en-US"],
    [["en"], "en-US"],
    [["ko-KR"], "ko"],
    [["ja-JP"], "ja"],
    [["nl", "es-MX"], "es"],
    [["nl"], "en-US"],
    [[], "en-US"],
  ] as const)("maps %j to %s", (preferred, expected) => {
    expect(matchProfileLanguage(preferred)).toBe(expected);
  });

  it("is the shared nine-locale registry, native names included", () => {
    expect(profileLanguages).toEqual(["en-US", "en-GB", "es", "it", "fr", "de", "pt", "ko", "ja"]);
    expect(profileLanguageNames.ko).toBe("한국어");
    expect(profileLanguageNames.ja).toBe("日本語");
  });

  it("reads navigator.languages first, then navigator.language", () => {
    expect(browserLanguages(["it-IT", "en"], "es")).toEqual(["it-IT", "en"]);
    expect(browserLanguages([], "fr-FR")).toEqual(["fr-FR"]);
    expect(browserLanguages(undefined, undefined)).toEqual([]);
  });
});

describe("auto-generated nicknames", () => {
  it("builds a playful adjective + animal name for the avatar and language", () => {
    expect(generateNickname("en-US", "🦊", () => 0)).toBe("Sunny Fox");
    expect(generateNickname("en-GB", "🦊", () => 0)).toBe("Sunny Fox");
    expect(generateNickname("es", "🐰", () => 0)).toBe("Soleado Conejo");
    expect(generateNickname("de", "🦉", () => 0.99)).toBe("Sanft Eule");
  });

  it("stays within the nickname length and never returns empty", () => {
    for (const language of profileLanguages) {
      const nickname = generateNickname(language, "🐢", () => 0.3);
      expect(nickname.length).toBeGreaterThan(0);
      expect(nickname.length).toBeLessThanOrEqual(20);
    }
  });
});

describe("cookie and localStorage sync", () => {
  it("saves to localStorage on localhost and does not set a Domain cookie", () => {
    const io = fakeIo({ hostname: "localhost" });
    const saved = saveProfile({ nickname: "Sunny Fox", avatar: "🦊", language: "en-US" }, io);
    expect(saved).toEqual({ nickname: "Sunny Fox", avatar: "🦊", language: "en-US", saved: true });
    expect(io.storage.getItem(PROFILE_STORAGE_KEY)).toContain("Sunny Fox");
    expect(io.cookies).toEqual([]);
    expect(loadProfile(io)?.nickname).toBe("Sunny Fox");
  });

  it("writes Domain=.avraverse.app cookies on the home host and subdomains", () => {
    for (const hostname of ["avraverse.app", "escaping-letters.avraverse.app", "workout.avraverse.app"]) {
      const io = fakeIo({ hostname });
      saveProfile({ nickname: "Happy Bunny", avatar: "🐰", language: "es" }, io);
      expect(io.cookies).toHaveLength(1);
      expect(io.cookies[0]).toContain(`${PROFILE_STORAGE_KEY}=`);
      expect(io.cookies[0]).toContain(`Domain=${PROFILE_COOKIE_DOMAIN}`);
      expect(io.cookies[0]).toContain("Path=/");
      expect(io.cookies[0]).toContain("SameSite=Lax");
      expect(io.cookies[0]).toContain("Secure");
      expect(loadProfile(io)?.avatar).toBe("🐰");
    }
  });

  it("does not treat pages.dev previews as the shared cookie domain", () => {
    expect(isAvraverseHost("avraverse-home.pages.dev")).toBe(false);
    const io = fakeIo({ hostname: "escaping-letters.pages.dev" });
    saveProfile({ nickname: "Lucky Owl", avatar: "🦉", language: "en-US" }, io);
    expect(io.cookies).toEqual([]);
    expect(loadProfile(io)?.nickname).toBe("Lucky Owl");
  });

  it("prefers the shared cookie and copies it into localStorage", () => {
    const cookieProfile = encodeURIComponent(
      JSON.stringify({ nickname: "Brave Turtle", avatar: "🐢", language: "it", saved: true }),
    );
    const io = fakeIo({
      hostname: "escaping-letters.avraverse.app",
      cookie: `${PROFILE_STORAGE_KEY}=${cookieProfile}`,
      storage: memoryStorage({
        [PROFILE_STORAGE_KEY]: JSON.stringify({
          nickname: "Old Nick",
          avatar: "🦊",
          language: "en-US",
          saved: true,
        }),
      }),
    });
    expect(loadProfile(io)).toEqual({
      nickname: "Brave Turtle",
      avatar: "🐢",
      language: "it",
      saved: true,
    });
    expect(io.storage.getItem(PROFILE_STORAGE_KEY)).toContain("Brave Turtle");
  });

  it("copies a localStorage profile onto the shared cookie on avraverse.app", () => {
    const io = fakeIo({
      hostname: "avraverse.app",
      storage: memoryStorage({
        [PROFILE_STORAGE_KEY]: JSON.stringify({
          nickname: "Kind Panda",
          avatar: "🐼",
          language: "pt",
          saved: true,
        }),
      }),
    });
    expect(hasSavedProfile(io)).toBe(true);
    expect(io.cookies[0]).toContain(`Domain=${PROFILE_COOKIE_DOMAIN}`);
    expect(loadProfile(io)?.language).toBe("pt");
  });

  it("migrates a saved legacy \"en\" profile language to en-US", () => {
    const io = fakeIo({
      storage: memoryStorage({
        [PROFILE_STORAGE_KEY]: JSON.stringify({
          nickname: "Sunny Fox",
          avatar: "🦊",
          language: "en",
          saved: true,
        }),
      }),
    });
    expect(loadProfile(io)?.language).toBe("en-US");
  });

  it("ignores a profile that was never marked saved", () => {
    const io = fakeIo({
      storage: memoryStorage({
        [PROFILE_STORAGE_KEY]: JSON.stringify({
          nickname: "Nope",
          avatar: "🦊",
          language: "en-US",
          saved: false,
        }),
      }),
    });
    expect(loadProfile(io)).toBeNull();
  });
});

describe("first-visit draft", () => {
  it("pre-fills language from the browser and generates a nickname", () => {
    const draft = draftFromBrowser(["fr-FR", "en"], () => 0);
    expect(draft).toEqual({ nickname: "Joyeux Renard", avatar: "🦊", language: "fr" });
  });

  it("falls back to English when the browser language is unsupported", () => {
    expect(draftFromBrowser(["nl-NL"], () => 0).language).toBe("en-US");
    expect(draftFromBrowser(["ko-KR"], () => 0).language).toBe("ko");
    expect(draftFromBrowser(["ja-JP"], () => 0).language).toBe("ja");
  });
});
