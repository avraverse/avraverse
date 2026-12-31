import { locales, setLocale } from "@avraverse/platform/i18n";
import { afterEach, describe, expect, it } from "vitest";
import { inCurrentLanguage, morningRoutine } from "./sample-routine";

afterEach(() => setLocale("en-US"));

const words = (routine: ReturnType<typeof morningRoutine>) => routine.steps.map((step) => step.word);

describe("sample routine", () => {
  it.each(locales)("is a valid routine in %s, with the same steps", (locale) => {
    setLocale(locale);
    expect(morningRoutine().steps.map((step) => step.id)).toEqual([
      "wake-up",
      "brush-teeth",
      "get-dressed",
      "breakfast",
    ]);
  });

  it("follows the language after it was saved in another one, in the saved order", () => {
    const saved = morningRoutine().moveStep("breakfast", 0);
    setLocale("es");
    const shown = inCurrentLanguage(saved);
    expect(shown.name).toBe("Por la mañana");
    expect(words(shown)).toEqual(["Desayunar", "Despertarse", "Lavarse los dientes", "Vestirse"]);
    expect(shown.steps[0]?.purpose).toBe("tener energía para el cole");
    setLocale("en-US");
    expect(inCurrentLanguage(shown)).toEqual(saved);
  });

  it("never changes what a parent wrote", () => {
    const saved = morningRoutine()
      .addStep({ id: "feed-the-cat", word: "Feed the cat", emoji: "🐈", purpose: "make a friend happy" })
      .setPurpose("wake-up", "say hello to the sun");
    setLocale("es");
    const shown = inCurrentLanguage(saved);
    expect(shown.steps[0]).toEqual(saved.steps[0]);
    expect(shown.steps.at(-1)).toEqual(saved.steps.at(-1));
  });
});
