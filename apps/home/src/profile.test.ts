// @vitest-environment happy-dom
import { setLocale, t } from "@avraverse/platform/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderProfileEditor } from "./profile";

afterEach(() => setLocale("en-US"));

describe("home profile editor", () => {
  it("shows the shared nickname, avatar and language", () => {
    const editor = renderProfileEditor(
      { nickname: "Sunny Fox", avatar: "🦊", language: "en-US" },
      () => {},
    );
    expect(editor.root.textContent).toContain(t("home.profileTitle"));
    expect(editor.root.querySelector<HTMLInputElement>("#homeNick")?.value).toBe("Sunny Fox");
    expect(editor.root.querySelector("#homeProfileLang")).toHaveProperty("value", "en-US");
    expect(editor.root.querySelector("select")).toBeNull();
    editor.root.querySelector<HTMLButtonElement>("#homeProfileLang")?.click();
    const options = [...document.querySelectorAll<HTMLButtonElement>(".avra-lang-option")];
    expect(options.map((option) => option.dataset.value)).toEqual(["en-US", "en-GB", "es", "it", "fr", "de", "pt", "ko", "ja"]);
    expect(options.map((option) => option.textContent).join()).toContain("한국어");
    expect(options.map((option) => option.textContent).join()).toContain("日本語");
    expect(document.querySelector(".avra-lang-list")).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(editor.root.querySelector('[data-avatar="🦊"]')?.getAttribute("aria-pressed")).toBe("true");
  });

  it("saves the edited nickname, avatar and language", () => {
    const onSave = vi.fn();
    const editor = renderProfileEditor(
      { nickname: "Sunny Fox", avatar: "🦊", language: "en-US" },
      onSave,
    );
    const nick = editor.root.querySelector<HTMLInputElement>("#homeNick");
    if (!nick) throw new Error("No nickname");
    nick.value = "Happy Bunny";
    editor.root.querySelector<HTMLButtonElement>('[data-avatar="🐰"]')?.click();
    editor.root.querySelector<HTMLButtonElement>("#homeProfileLang")?.click();
    document.querySelector<HTMLButtonElement>('.avra-lang-option[data-value="it"]')?.click();
    editor.root.querySelector<HTMLButtonElement>("#homeSaveProfile")?.click();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      nickname: "Happy Bunny",
      avatar: "🐰",
      language: "it",
    });
  });

  it("is compact when saved and shows saved feedback, then collapses", () => {
    const editor = renderProfileEditor({ nickname: "Sunny Fox", avatar: "🦊", language: "en-US" }, () => {});
    const root = editor.root as HTMLDetailsElement;
    expect(root.open).toBe(false);
    expect(root.querySelector("summary")?.textContent).toContain("🦊 Sunny Fox");
    root.open = true;
    root.querySelector<HTMLButtonElement>("#homeSaveProfile")?.click();
    expect(root.querySelector("#homeProfileStatus")?.textContent).toContain(t("home.profileSaved"));
    expect(root.open).toBe(false);
  });

  it("re-rolls the nickname with shuffle", () => {
    const editor = renderProfileEditor(
      { nickname: "Sunny Fox", avatar: "🦊", language: "en-US" },
      () => {},
    );
    const nick = editor.root.querySelector<HTMLInputElement>("#homeNick");
    if (!nick) throw new Error("No nickname");
    editor.root.querySelector<HTMLButtonElement>("#homeShuffle")?.click();
    expect(nick.value).toMatch(/^[A-Za-z]+ Fox$/);
  });
});
