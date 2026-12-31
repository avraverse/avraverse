// @vitest-environment happy-dom
import { locales, setLocale, t, textIn } from "@avraverse/platform/i18n";
import { afterEach, describe, expect, it } from "vitest";
import { mountMyDay } from "./my-day";
import { morningRoutine } from "./my-day/sample-routine";

/** Every app source file except tests, as text. */
const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Every literal key passed to `t(...)` in the app. */
const usedKeys = [
  ...new Set(
    Object.values(sources).flatMap((source) =>
      [...source.matchAll(/\bt\(\s*["'`]([\w.]+)["'`]/g)].map((match) => match[1] as string),
    ),
  ),
];

const keepOrder = <T>(items: readonly T[]): T[] => [...items];

afterEach(() => setLocale("en-US"));

describe("i18n: the real locales", () => {
  it("finds the keys the app uses", () => {
    expect(usedKeys).toEqual(expect.arrayContaining(["myDay.progress", "editRoutine.purpose"]));
  });

  it.each(usedKeys)("has a text for %s in every language", (key) => {
    for (const locale of locales) expect(() => textIn(locale, key)).not.toThrow();
  });

  it.each(locales)("renders the kids' view and the whole parent editor in %s without a missing text", (locale) => {
    setLocale(locale);
    const wakeUp = t("sampleRoutine.wakeUp.word");
    const screen = document.createElement("div");
    mountMyDay(screen, morningRoutine(), (routine, stepId) => routine.complete(stepId), keepOrder);

    const forParents = Array.from(screen.querySelectorAll("button")).find(
      (button) => button.textContent === t("myDay.forParents"),
    );
    expect(forParents).toBeDefined();
    forParents?.click();

    // A purpose that names its step, so the error message renders too.
    const purposeOfWakeUp = Array.from(screen.querySelectorAll("label"))
      .find((label) => label.textContent?.startsWith(t("editRoutine.purposeOf", { word: wakeUp })))
      ?.querySelector("input");
    expect(purposeOfWakeUp).toBeDefined();
    if (!purposeOfWakeUp) return;
    purposeOfWakeUp.value = `${wakeUp} your body`;
    purposeOfWakeUp.dispatchEvent(new Event("change", { bubbles: true }));

    const text = screen.textContent ?? "";
    expect(text).toContain(t("editRoutine.title"));
    expect(text).toContain(t("editRoutine.purpose"));
    expect(text).toContain(t("editRoutine.errors.purposeNamesStep", { word: wakeUp }));
    expect(text).not.toMatch(/\b(myDay|editRoutine|sampleRoutine|language)\.\w+/);
  });
});
