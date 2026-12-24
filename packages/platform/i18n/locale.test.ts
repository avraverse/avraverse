import { describe, expect, it } from "vitest";
import { locales, matchLocale, saveLocale, startLocale } from "./locale";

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
    [["en-GB", "es"], "en"],
    [["ja", "es-MX"], "es"],
    [["ja"], "en"],
    [[], "en"],
  ])("for a device set to %j is %s", (preferred, expected) => {
    expect(matchLocale(preferred)).toBe(expected);
  });

  it("is the device's until one is chosen, and then the chosen one", () => {
    const storage = fakeStorage();
    expect(startLocale(storage, ["es-ES"])).toBe("es");
    expect(saveLocale(storage, "en")).toBe(true);
    expect(startLocale(storage, ["es-ES"])).toBe("en");
  });

  it("ignores a saved language the apps don't have", () => {
    expect(startLocale(fakeStorage({ "avraverse.locale": "xx" }), ["es"])).toBe("es");
  });

  it("still follows the device when storage is blocked", () => {
    expect(startLocale(blockedStorage, ["es"])).toBe("es");
    expect(saveLocale(blockedStorage, locales[0])).toBe(false);
  });
});
