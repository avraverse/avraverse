// @vitest-environment happy-dom
import { t } from "@avraverse/platform/i18n";
import { describe, expect, it } from "vitest";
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

describe("i18n: the real English locale", () => {
  it("finds the keys the app uses", () => {
    expect(usedKeys).toEqual(expect.arrayContaining(["myDay.progress", "editRoutine.purpose"]));
  });

  it.each(usedKeys)("has a text for %s", (key) => {
    expect(() => t(key)).not.toThrow();
  });

  it("renders the kids' view and the whole parent editor without a missing text", () => {
    const screen = document.createElement("div");
    mountMyDay(screen, morningRoutine, (routine, stepId) => routine.complete(stepId), keepOrder);

    const forParents = Array.from(screen.querySelectorAll("button")).find(
      (button) => button.textContent === "For parents",
    );
    expect(forParents).toBeDefined();
    forParents?.click();

    // A purpose that names its step, so the error message renders too.
    const purposeOfWakeUp = Array.from(screen.querySelectorAll("label"))
      .find((label) => label.textContent?.startsWith("What Wake up is for"))
      ?.querySelector("input");
    expect(purposeOfWakeUp).toBeDefined();
    if (!purposeOfWakeUp) return;
    purposeOfWakeUp.value = "wake your body";
    purposeOfWakeUp.dispatchEvent(new Event("change", { bubbles: true }));

    const text = screen.textContent ?? "";
    expect(text).toContain("Edit routine");
    expect(text).toContain("What is it for? (optional)");
    expect(text).toContain('"What is it for?" can\'t use the words of "Wake up"');
    expect(text).not.toMatch(/\b(myDay|editRoutine)\.\w+/);
  });
});
