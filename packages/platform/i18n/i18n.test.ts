import { afterEach, describe, expect, it } from "vitest";
import { type Locale, locales, setLocale, t, textIn } from "./index";
import de from "./locales/de.json";
import enGB from "./locales/en-GB.json";
import enUS from "./locales/en-US.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import itLocale from "./locales/it.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";
import pt from "./locales/pt.json";

const files: Readonly<Record<Locale, object>> = {
  "en-US": enUS,
  "en-GB": enGB,
  es,
  it: itLocale,
  fr,
  de,
  pt,
  ko,
  ja,
};

/** Every text of a locale file, as [key, text]. */
const texts = (node: object, path = ""): [string, string][] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [[path + key, value]] : texts(value, `${path + key}.`),
  );

const textsOf = (locale: Locale) => texts(files[locale]);
const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();

afterEach(() => setLocale("en-US"));

describe("i18n", () => {
  it("fills placeholders in a translated text", () => {
    expect(t("myDay.progress", { completed: 2, total: 4 })).toBe("2 of 4");
  });

  it("returns a translated text without placeholders", () => {
    expect(t("myDay.done")).toBe("Done!");
  });

  it("uses the chosen language", () => {
    setLocale("es");
    expect(t("myDay.progress", { completed: 2, total: 4 })).toBe("2 de 4");
    expect(textIn("en-US", "myDay.done")).toBe("Done!");
  });

  it("spells the exam text the US way in en-US and the UK way in en-GB", () => {
    expect(textIn("en-US", "home.apps.examPractice.about")).toContain("Practice");
    expect(textIn("en-GB", "home.apps.examPractice.about")).toContain("Practise");
  });

  it("names the language and the key of a missing text", () => {
    setLocale("es");
    expect(() => t("myDay.nope")).toThrow("Missing translation (es): myDay.nope");
  });
});

describe("locale files", () => {
  it.each(locales)("%s has the same texts and placeholders as English, and none is empty", (locale) => {
    const shape = (entries: [string, string][]) =>
      Object.fromEntries(entries.map(([key, text]) => [key, placeholders(text)]));
    expect(shape(textsOf(locale))).toEqual(shape(textsOf("en-US")));
    expect(textsOf(locale).filter(([, text]) => !text.trim())).toEqual([]);
  });
});
