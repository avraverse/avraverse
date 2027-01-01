// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import partsCss from "./parts.css?raw";
import { chooseLanguage, renderLanguageChoice } from "./language-choice";

describe("language bottom sheet", () => {
  it("renders all 9 locales incl. 한국어/日本語 in a scrollable in-app sheet, never a native select", () => {
    const choose = vi.fn();
    const root = renderLanguageChoice(choose);
    document.body.append(root);
    expect(root.querySelector("select")).toBeNull();
    root.querySelector<HTMLButtonElement>(".avra-lang-trigger")?.click();
    const list = document.querySelector(".avra-lang-list");
    expect(list).not.toBeNull();
    const options = [...document.querySelectorAll<HTMLButtonElement>(".avra-lang-option")];
    expect(options.map((option) => option.dataset.value)).toEqual([
      "en-US", "en-GB", "es", "it", "fr", "de", "pt", "ko", "ja",
    ]);
    expect(options.map((option) => option.textContent)).toContain("한국어✓".slice(0, 3));
    expect(options.at(-1)?.textContent).toContain("日本語");
    // Scrollable sheet contract: capped height + own scroll + safe-area padding.
    expect(partsCss).toContain("max-height: min(80dvh");
    expect(partsCss).toContain("overflow-y: auto");
    expect(partsCss).toContain("-webkit-overflow-scrolling: touch");
    expect(partsCss).toContain("env(safe-area-inset-bottom");
    options.find((option) => option.dataset.value === "ja")?.click();
    expect(choose).toHaveBeenCalledExactlyOnceWith("ja");
    expect(document.querySelector(".avra-lang-backdrop")).toBeNull();
  });

  it("moves the shared profile too, so My Day does not stay in Spanish", () => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "avraverse.profile",
      JSON.stringify({ nickname: "Sunny Fox", avatar: "🦊", language: "es", saved: true }),
    );
    const reload = vi.fn();
    chooseLanguage("ja", reload);
    expect(window.localStorage.getItem("avraverse.locale")).toBe("ja");
    expect(JSON.parse(window.localStorage.getItem("avraverse.profile") ?? "{}")).toEqual({
      nickname: "Sunny Fox", avatar: "🦊", language: "ja", saved: true,
    });
    expect(reload).toHaveBeenCalledOnce();
  });

  it("closes on Escape and backdrop tap without choosing", () => {
    const choose = vi.fn();
    const root = renderLanguageChoice(choose);
    document.body.append(root);
    root.querySelector<HTMLButtonElement>(".avra-lang-trigger")?.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(document.querySelector(".avra-lang-backdrop")).toBeNull();
    root.querySelector<HTMLButtonElement>(".avra-lang-trigger")?.click();
    document.querySelector<HTMLElement>(".avra-lang-backdrop")?.click();
    expect(document.querySelector(".avra-lang-backdrop")).toBeNull();
    expect(choose).not.toHaveBeenCalled();
  });
});
