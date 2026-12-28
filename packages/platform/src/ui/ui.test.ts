// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "../../i18n";
import { allLinksUrl, contactEmail, socialLinks } from "../brand";
import { renderBuildInfo, renderContact, renderLanguageChoice } from "./index";
import css from "./parts.css?raw";
import theme from "./theme.css?raw";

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
});

describe("version line", () => {
  it("shows the version and the deployment time in Spain", () => {
    expect(renderBuildInfo({ version: "a0310e1", deployedAt: "2026-12-23T17:44:52Z" }).textContent).toBe(
      "Version a0310e1 · Last updated 23 Dec 2026, 18:44 (Spain time)",
    );
  });
});

describe("the look of the parts", () => {
  it("only uses values the shared theme has, and no colour of its own", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
    for (const [, name] of css.matchAll(/var\((--[\w-]+)\)/g)) expect(theme).toContain(`${name}:`);
  });
});
