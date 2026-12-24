import { describe, expect, it } from "vitest";
import learningHtml from "../../../../apps/learning/index.html?raw";
import workoutCopy from "../../../../apps/workout/avra-i18n.js?raw";
import { localeNames, matchLocale } from "../locale";
import original from "./avra-i18n.js?raw";

type AvraI18n = {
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

const messages = { es: { "{n} of {total}": "{n} de {total}" } };

describe("language support for the apps with no build step", () => {
  it("is the same in Avra Workout and in the exam simulator", () => {
    expect(workoutCopy).toBe(original);
    expect(learningHtml).toContain(`<script>\n${original}</script>`);
  });

  it.each([[["es-AR"]], [["ja", "es-MX"]], [["en-GB", "es"]], [["ja"]], [[]]])(
    "starts in the same language as the other apps on a device set to %j",
    (languages) => {
      expect(load(languages).create("en", messages).locale).toBe(matchLocale(languages));
    },
  );

  it("prefers the language chosen in the app, unless it doesn't have it", () => {
    expect(load(["es"], "en").create("en", messages).locale).toBe("en");
    expect(load(["es"], "xx").create("en", messages).locale).toBe("es");
  });

  it("translates, fills placeholders and falls back to the source text", () => {
    const { tr } = load(["es"]).create("en", messages);
    expect(tr("{n} of {total}", { n: 1, total: 3 })).toBe("1 de 3");
    expect(tr("Not translated {n}", { n: 1 })).toBe("Not translated 1");
  });

  it("names the languages like the other apps", () => {
    for (const [locale, name] of Object.entries(localeNames)) expect(original).toContain(`${locale}: '${name}'`);
  });
});
