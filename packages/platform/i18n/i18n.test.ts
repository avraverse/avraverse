import { afterEach, describe, expect, it } from "vitest";
import { type Locale, locales, setLocale, t, textIn } from "./index";
import en from "./locales/en.json";
import es from "./locales/es.json";

const files: Readonly<Record<Locale, object>> = { en, es };

/** Every text of a locale file, as [key, text]. */
const texts = (node: object, path = ""): [string, string][] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [[path + key, value]] : texts(value, `${path + key}.`),
  );

const textsOf = (locale: Locale) => texts(files[locale]);
const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();

afterEach(() => setLocale("en"));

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
    expect(textIn("en", "myDay.done")).toBe("Done!");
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
    expect(shape(textsOf(locale))).toEqual(shape(textsOf("en")));
    expect(textsOf(locale).filter(([, text]) => !text.trim())).toEqual([]);
  });
});
