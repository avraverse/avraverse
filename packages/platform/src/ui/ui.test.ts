// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "../../i18n";
import { allLinksUrl, contactEmail, socialLinks } from "../brand";
import { renderBuildInfo, renderContact, renderLanguageChoice } from "./index";
import css from "./parts.css?raw";
import theme from "./theme.css?raw";

afterEach(() => setLocale("en-US"));

describe("language choice", () => {
  it("shows every language in its own words, with the current one selected", () => {
    setLocale("es");
    const root = renderLanguageChoice();
    document.body.append(root);
    expect(root.querySelector("select")).toBeNull();
    root.querySelector<HTMLButtonElement>(".avra-lang-trigger")?.click();
    const options = [...document.querySelectorAll<HTMLButtonElement>(".avra-lang-option")];
    expect(options.map((option) => option.textContent?.replace("✓", ""))).toEqual([
      "English (US)", "English (UK)", "Español", "Italiano", "Français", "Deutsch", "Português", "한국어", "日本語",
    ]);
    expect(options.find((option) => option.getAttribute("aria-selected") === "true")?.dataset.value).toBe("es");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });

  it("passes on the language that was picked", () => {
    const choose = vi.fn();
    const root = renderLanguageChoice(choose);
    document.body.append(root);
    root.querySelector<HTMLButtonElement>(".avra-lang-trigger")?.click();
    document.querySelector<HTMLButtonElement>('.avra-lang-option[data-value="es"]')?.click();
    expect(choose).toHaveBeenCalledExactlyOnceWith("es");
  });
});

const answer = (section: HTMLElement, text: string) => {
  const input = section.querySelector("input");
  if (!input) throw new Error("No question");
  input.value = text;
  section.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
};

describe("contact and feedback", () => {
  it("keeps the links hidden after a wrong answer", () => {
    const section = renderContact("Avra My Day", () => 0); // 6 × 6
    answer(section, "35");
    expect(section.querySelector("a")).toBeNull();
    expect(section.textContent).toContain("That's not it");
  });

  it("shows the email, every social link and the thank you after the right answer", () => {
    const section = renderContact("Avra My Day", () => 0);
    answer(section, "36");
    const links = [...section.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(links).toEqual([
      `mailto:${contactEmail}?subject=Avra%20My%20Day%20feedback`,
      ...socialLinks.map((link) => link.url),
      allLinksUrl,
    ]);
    expect(section.textContent).toContain("All links");
    expect(section.textContent).toContain("Thank you in advance!");
  });

  it("can show public contact links with no gate and no duplicate socials", () => {
    const section = renderContact("Avraverse", () => 0, { gate: false, socials: false });
    expect(section.querySelector("form")).toBeNull();
    const links = [...section.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(links).toEqual([`mailto:${contactEmail}?subject=Avraverse%20feedback`, allLinksUrl]);
  });
});

describe("version line", () => {
  const info = { version: "a0310e1", deployedAt: "2026-12-23T17:44:52Z" };

  it("shows app name, version and deployment time in Spain, in that order", () => {
    expect(renderBuildInfo(info, "Avra My Day", "v3").textContent).toBe(
      "Avra My Day v3 · Version a0310e1 · Last updated Dec 23, 2026, 18:44 (Spain time)",
    );
  });

  it("keeps a human version after the app name", () => {
    expect(renderBuildInfo(info, "Avraverse Escaping Letters", "v44").textContent).toBe(
      "Avraverse Escaping Letters v44 · Version a0310e1 · Last updated Dec 23, 2026, 18:44 (Spain time)",
    );
  });

  it("says the same stamp in Spanish", () => {
    setLocale("es");
    expect(renderBuildInfo(info, "Avra Workout", "v24").textContent).toMatch(
      /^Avra Workout v24 · Versión a0310e1 · Última actualización .*18:44 \(hora de España\)$/,
    );
  });
});

describe("the look of the parts", () => {
  it("only uses values the shared theme has, and no colour of its own", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
    for (const [, name] of css.matchAll(/var\((--[\w-]+)\)/g)) expect(theme).toContain(`${name}:`);
  });
});
