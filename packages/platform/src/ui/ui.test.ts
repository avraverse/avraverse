// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "../../i18n";
import { renderBuildInfo, renderLanguageChoice } from "./index";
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
