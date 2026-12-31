import { describe, expect, it } from "vitest";
import chatRpgCopy from "../../../../apps/chat-rpg/avra-i18n.js?raw";
import learningHtml from "../../../../apps/learning/index.html?raw";
import workoutCopy from "../../../../apps/workout/avra-i18n.js?raw";
import { localeNames } from "../locale";
import original from "./avra-i18n.js?raw";

type AvraI18n = {
  NAMES: Record<string, string>;
  create(
    source: string,
    messages: Record<string, Record<string, string>>,
  ): { locale: string; tr(text: string, params?: Record<string, string | number>): string };
};

/** Runs the script as a page would, on a device set to `languages`. */
const load = (languages: string[], saved: string | null = null): AvraI18n => {
  const page = {
    navigator: { languages },
    localStorage: { getItem: (key: string) => (key === "avraverse.locale" ? saved : null) },
  } as unknown as { AvraI18n: AvraI18n };
  new Function("window", original)(page);
  return page.AvraI18n;
};

const SHARED = {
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
const messages = {
  "en-GB": { Customize: "Customise" },
  es: { "{n} of {total}": "{n} de {total}" },
  it: {}, fr: {}, de: {}, pt: {}, ko: {}, ja: {},
};

describe("language support for the apps with no build step", () => {
  it("is the same in Avra Workout, Avra Realms and the exam simulator", () => {
    expect(workoutCopy).toBe(original);
    expect(chatRpgCopy).toBe(original);
    expect(learningHtml).toContain(`<script>\n${original}</script>`);
  });

  it("registers the nine shared languages with native names", () => {
    expect(load([]).NAMES).toEqual(SHARED);
    for (const [locale, name] of Object.entries(localeNames)) {
      if (locale in SHARED) expect(original).toContain(`'${name}'`);
    }
  });

  it.each([
    [["es-AR"], "es"],
    [["ja", "es-MX"], "ja"],
    [["ko-KR"], "ko"],
    [["en-GB", "es"], "en-GB"],
    [["en-AU"], "en-US"],
    [["en"], "en-US"],
    [["xx"], "en-US"],
    [[], "en-US"],
  ])("starts in %j as %s", (languages, expected) => {
    expect(load(languages as string[]).create("en-US", messages).locale).toBe(expected);
  });

  it("migrates a stored legacy 'en' to en-US and prefers the chosen language", () => {
    expect(load(["es"], "en").create("en-US", messages).locale).toBe("en-US");
    expect(load(["es"], "ja").create("en-US", messages).locale).toBe("ja");
    expect(load(["es"], "xx").create("en-US", messages).locale).toBe("es");
  });

  it("translates, fills placeholders, applies UK variants and falls back to the source text", () => {
    const es = load(["es"]).create("en-US", messages);
    expect(es.tr("{n} of {total}", { n: 1, total: 3 })).toBe("1 de 3");
    expect(es.tr("Not translated {n}", { n: 1 })).toBe("Not translated 1");
    expect(load(["en-GB"]).create("en-US", messages).tr("Customize")).toBe("Customise");
    expect(load(["ja"]).create("en-US", messages).tr("Customize")).toBe("Customize");
  });
});
