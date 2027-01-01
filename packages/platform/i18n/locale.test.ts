import { describe, expect, it } from "vitest";
import { localeNames, locales, matchLocale, normalizeLocale, savedLocale, saveLocale, startLocale } from "./locale";

const fakeStorage = (saved: Record<string, string> = {}) => ({
  getItem: (key: string) => saved[key] ?? null,
  setItem: (key: string, value: string) => {
    saved[key] = value;
  },
});

const blockedStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("language", () => {
  it.each([
    [["es-ES", "en"], "es"],
    [["es-AR"], "es"],
    [["ES"], "es"],
    [["en-GB", "es"], "en-GB"],
    [["en-US"], "en-US"],
    [["en-AU", "es"], "en-US"],
    [["en"], "en-US"],
    [["it-IT"], "it"],
    [["fr-CA", "en"], "fr"],
    [["de-DE"], "de"],
    [["pt-BR"], "pt"],
    [["ko-KR", "en"], "ko"],
    [["ja-JP"], "ja"],
    [["nl", "es-MX"], "es"],
    [["nl"], "en-US"],
    [[], "en-US"],
  ])("for a device set to %j is %s", (preferred, expected) => {
    expect(matchLocale(preferred)).toBe(expected);
  });

  it("is the same nine locales, in the same order, with native names", () => {
    expect(locales).toEqual(["en-US", "en-GB", "es", "it", "fr", "de", "pt", "ko", "ja"]);
    expect(locales.map((locale) => localeNames[locale])).toEqual([
      "English (US)", "English (UK)", "Español", "Italiano", "Français", "Deutsch", "Português", "한국어", "日本語",
    ]);
  });

  it("is the device's until one is chosen, and then the chosen one", () => {
    const storage = fakeStorage();
    expect(startLocale(storage, ["es-ES"])).toBe("es");
    expect(saveLocale(storage, "en-GB")).toBe(true);
    expect(startLocale(storage, ["es-ES"])).toBe("en-GB");
  });

  it("migrates a saved legacy \"en\" to en-US", () => {
    expect(normalizeLocale("en")).toBe("en-US");
    expect(normalizeLocale("en-GB")).toBe("en-GB");
    expect(normalizeLocale("xx")).toBeUndefined();
    expect(startLocale(fakeStorage({ "avraverse.locale": "en" }), ["es"])).toBe("en-US");
  });

  it("ignores a saved language the apps don't have", () => {
    expect(startLocale(fakeStorage({ "avraverse.locale": "xx" }), ["es"])).toBe("es");
  });

  it("exposes only an explicit choice, so it can beat a Spanish shared profile", () => {
    expect(savedLocale(fakeStorage())).toBeUndefined();
    for (const locale of locales) {
      expect(savedLocale(fakeStorage({ "avraverse.locale": locale }))).toBe(locale);
    }
    expect(savedLocale(blockedStorage)).toBeUndefined();
  });

  it("still follows the device when storage is blocked", () => {
    expect(startLocale(blockedStorage, ["es"])).toBe("es");
    expect(saveLocale(blockedStorage, locales[0])).toBe(false);
  });
});
