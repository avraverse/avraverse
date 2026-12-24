// @vitest-environment happy-dom
import { setLocale } from "@avraverse/platform/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderLanguageChoice } from "./language-choice";
import { mountMyDay } from "./my-day";
import { morningRoutine } from "./my-day/sample-routine";

afterEach(() => setLocale("en"));

describe("language choice", () => {
  it("shows every language in its own words, with the current one selected", () => {
    setLocale("es");
    const select = renderLanguageChoice().querySelector("select");
    expect([...(select?.options ?? [])].map((option) => option.textContent)).toEqual(["English", "Español"]);
    expect(select?.value).toBe("es");
  });

  it("passes on the language that was picked", () => {
    const choose = vi.fn();
    const select = renderLanguageChoice(choose).querySelector("select");
    if (!select) throw new Error("No choice");
    select.value = "es";
    select.dispatchEvent(new Event("change"));
    expect(choose).toHaveBeenCalledExactlyOnceWith("es");
  });

  it("is in the parents' view, not in the kids' view", () => {
    const screen = document.createElement("div");
    mountMyDay(screen, morningRoutine());
    expect(screen.querySelector(".language-choice")).toBeNull();
    screen.querySelector<HTMLButtonElement>(".my-day__for-parents")?.click();
    expect(screen.querySelector(".language-choice")).not.toBeNull();
  });
});
