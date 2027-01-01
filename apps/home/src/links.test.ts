// @vitest-environment happy-dom
import { aiLoungeLinks, allLinksUrl, appUrls, brand, homeUrl, socialLinks, tipUrl } from "@avraverse/platform/brand";
import { locales, setLocale, t } from "@avraverse/platform/i18n";
import theme from "@avraverse/platform/ui/theme.css?raw";
import { afterEach, describe, expect, it } from "vitest";
import { activeApps, apps } from "./apps";
import css from "./links.css?raw";
import { renderLinksPage } from "./links";

afterEach(() => setLocale("en-US"));

const hrefs = (page: HTMLElement): string[] =>
  [...page.querySelectorAll("a")].map((link) => link.getAttribute("href") ?? "");

describe("links page", () => {
  it("lists the home app and every app that is already online", () => {
    const page = renderLinksPage();
    expect(hrefs(page).slice(0, 1 + activeApps.length)).toEqual([homeUrl, ...activeApps.map((app) => app.url)]);
    expect(page.textContent).toContain(brand.name);
    expect(page.textContent).toContain(t("links.homeAbout"));
    expect(page.textContent).not.toContain("Pick an app to open it.");
    expect(page.textContent).toContain("Avra My Day");
    expect(page.textContent).toContain("Avra Workout");
    expect(page.textContent).toContain("Avraverse Escaping Letters");
    const escaping = [...page.querySelectorAll("a")].find((link) => link.textContent?.includes("Avraverse Escaping Letters"));
    expect(escaping?.querySelector("img")?.getAttribute("src")).toBe("/app-icons/escaping-letters.svg");
    expect(page.textContent).not.toContain("Not ready yet");
    expect(page.textContent).toContain("Avra Pantry");
    expect(apps.some((app) => app.url === undefined)).toBe(true);
    expect(activeApps.map((app) => app.url)).toEqual([appUrls.myDay, appUrls.workout, appUrls.escapingLetters, "https://rpg.avraverse.app/", "https://pantry.avraverse.app/", "https://avraverse.app/roadmap"]);
  });

  it("lists every social profile from the shared brand list", () => {
    const page = renderLinksPage();
    for (const link of socialLinks) expect(hrefs(page)).toContain(link.url);
    const row = [...page.querySelectorAll<HTMLAnchorElement>(".links-social-link")];
    expect(row.map((link) => link.getAttribute("href"))).toEqual(socialLinks.map((link) => link.url));
    for (const [index, link] of row.entries()) {
      expect(link.textContent?.trim()).toBe("");
      expect(link.title).toBe(socialLinks[index]?.name);
      expect(link.getAttribute("aria-label")).toContain(socialLinks[index]?.name);
    }
  });

  it("shows the AI Lounge profile and invite with clear labels", () => {
    const page = renderLinksPage();
    expect(page.querySelector('[title="AI Lounge"]')).not.toBeNull();
    expect(page.textContent).toContain("AI Lounge invite link");
    expect(hrefs(page)).toContain("https://lounge.ai/@fgiaquintaruiz");
    expect(hrefs(page)).toContain("https://lounge.ai/join/FGIAQUINTARUIZ");
    expect(aiLoungeLinks.map((link) => link.url)).toEqual([
      "https://lounge.ai/@fgiaquintaruiz",
      "https://lounge.ai/join/FGIAQUINTARUIZ",
    ]);
  });

  it("shows each AI Lounge address once", () => {
    const urls = hrefs(renderLinksPage());
    expect(urls.filter((url) => url === "https://lounge.ai/@fgiaquintaruiz")).toHaveLength(1);
    expect(urls.filter((url) => url === "https://lounge.ai/join/FGIAQUINTARUIZ")).toHaveLength(1);
  });

  it("hides the tip jar until a URL is set", () => {
    expect(tipUrl).toBe("");
    expect(renderLinksPage().textContent).not.toContain("Buy us a coffee");
    const withTip = renderLinksPage({ tipUrl: "https://ko-fi.com/avraverse" });
    expect(withTip.textContent).toContain("Buy us a coffee");
    expect(hrefs(withTip)).toContain("https://ko-fi.com/avraverse");
  });

  it("does not send people to the All links page from itself", () => {
    expect(hrefs(renderLinksPage())).not.toContain(allLinksUrl);
  });

  it.each(locales)("shows every text in %s", (locale) => {
    setLocale(locale);
    const page = renderLinksPage();
    const text = page.textContent ?? "";
    expect(text).toContain(t("links.apps"));
    expect(text).toContain(t("links.social"));
    expect(page.querySelector('[title="AI Lounge"]')).not.toBeNull();
    expect(text).toContain(t("links.aiLoungeInvite"));
    expect(text).not.toMatch(/\blinks\.\w+|\{\w+\}/);
  });
});

describe("the look of the links page", () => {
  it("takes every colour from the shared theme, and only uses values it has", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
    const used = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const name of used) expect(theme).toContain(`${name}:`);
  });
});
