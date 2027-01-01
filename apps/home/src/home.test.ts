// @vitest-environment happy-dom
import { appUrls, socialLinks } from "@avraverse/platform/brand";
import { locales, setLocale, t } from "@avraverse/platform/i18n";
import theme from "@avraverse/platform/ui/theme.css?raw";
import { afterEach, describe, expect, it } from "vitest";
import myDayIcon from "../../web/public/icon.svg?raw";
import workoutIcon from "../../workout/icon.svg?raw";
import { apps } from "./apps";
import css from "./home.css?raw";
import { renderHome } from "./home";

const iconCopies = import.meta.glob<string>("../public/app-icons/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

const card = (home: HTMLElement, name: string): HTMLElement => {
  const found = [...home.querySelectorAll<HTMLElement>(".app-card")].find(
    (each) => each.querySelector(".app-card__name")?.textContent === name,
  );
  if (!found) throw new Error(`No card for ${name}`);
  return found;
};

afterEach(() => setLocale("en-US"));

describe("home screen", () => {
  it("has a card for every app", () => {
    const names = [...renderHome(apps).querySelectorAll(".app-card__name")].map((name) => name.textContent);
    expect(names).toEqual(["Avra My Day", "Avra Workout", "Avraverse Escaping Letters", "Avra Realms", "Avra Pantry", "Avra Exam Practice", "Roadmap"]);
  });

  it("opens the apps that are online", () => {
    const home = renderHome(apps);
    const links = [...home.querySelectorAll(".home__apps a")].map((link) => link.getAttribute("href"));
    expect(appUrls.myDay).toBe("https://myday.avraverse.app/");
    expect(links).toEqual([appUrls.myDay, appUrls.workout, appUrls.escapingLetters, "https://rpg.avraverse.app/", "https://pantry.avraverse.app/", "https://avraverse.app/roadmap"]);
    expect(card(home, "Avra My Day").textContent).not.toContain("Not ready yet");
  });

  it("opens Avra Pantry at its live address", () => {
    const pantry = card(renderHome(apps), "Avra Pantry");
    expect(pantry.textContent).not.toContain("Not ready yet");
    expect(pantry.closest("a")?.getAttribute("href")).toBe("https://pantry.avraverse.app/");
  });

  it("is one list for the whole family, apps first and Roadmap at the bottom", () => {
    const home = renderHome(apps);
    expect(home.querySelectorAll(".home__apps")).toHaveLength(1);
    const cards = [...home.querySelectorAll(".app-card")];
    expect(cards.at(-1)?.querySelector(".app-card__name")?.textContent).toBe("Roadmap");
    const opens = cards.slice(0, -1).map((each) => each.matches("a"));
    expect(opens).toEqual([...opens].sort((one, other) => Number(other) - Number(one)));
  });

  it("shows every Avraverse social as an icon-only row with accessible labels", () => {
    const home = renderHome(apps);
    const social = [...home.querySelectorAll<HTMLAnchorElement>(".home__social-link")];
    const expected = [
      ...socialLinks,
      { name: "dev.to", url: "https://dev.to/avraverse" },
    ];
    expect(social.map((link) => link.getAttribute("href"))).toEqual(expected.map((link) => link.url));
    for (const [index, link] of social.entries()) {
      expect(["", "DEV", "AI"]).toContain(link.textContent?.trim());
      expect(link.title).toBe(expected[index]?.name);
      expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
      expect(link.getAttribute("aria-label")).toContain(expected[index]?.name);
      expect(link.target).toBe("_blank");
      expect(link.rel).toContain("noopener");
    }
    expect(home.querySelector(".home__social")?.getAttribute("aria-labelledby")).toBe("home-social-title");
  });

  it.each(locales)("shows every text in %s", (locale) => {
    setLocale(locale);
    const text = renderHome(apps).textContent ?? "";
    expect(text).toContain(t("home.intro"));
    expect(text).toContain("Avra Exam Practice");
    expect(text).not.toMatch(/\bhome\.\w+|\{\w+\}/);
  });
});

describe("the look of the home screen", () => {
  it("takes every colour from the shared theme, and only uses values it has", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i);
    const used = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const name of used) expect(theme).toContain(`${name}:`);
  });

  it.each([
    ["my-day", myDayIcon],
    ["workout", workoutIcon],
  ])("shows the same icon as the %s app itself", (name, original) => {
    expect(iconCopies[`../public/app-icons/${name}.svg`]).toBe(original);
  });

  it("shows the same navy-and-gold Escaping Letters icon as the app itself", () => {
    const homeIcons = import.meta.glob<string>("../public/app-icons/escaping-letters.svg", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const appIcons = import.meta.glob<string>("../../escaping-letters/public/icons/icon.svg", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const homeIcon = Object.values(homeIcons)[0] ?? "";
    const appIcon = Object.values(appIcons)[0] ?? "";
    expect(homeIcon).toBe(appIcon);
  });
});
