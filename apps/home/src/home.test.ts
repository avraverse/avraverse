// @vitest-environment happy-dom
import { appUrls } from "@avraverse/platform/brand";
import { locales, setLocale, t } from "@avraverse/platform/i18n";
import theme from "@avraverse/platform/ui/theme.css?raw";
import { afterEach, describe, expect, it } from "vitest";
import myDayIcon from "../../web/public/icon.svg?raw";
import workoutIcon from "../../workout/icon.svg?raw";
import escapingLettersIcon from "../../escaping-letters/icons/icon.svg?raw";
import { type AppEntry, apps } from "./apps";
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

afterEach(() => setLocale("en"));

describe("home screen", () => {
  it("has a card for every app", () => {
    const names = [...renderHome(apps).querySelectorAll(".app-card__name")].map((name) => name.textContent);
    expect(names).toEqual(["Avra My Day", "Escaping Letters", "Exam practice", "Family Pantry", "Avra Workout"]);
  });

  it("opens the apps that are online", () => {
    const home = renderHome(apps);
    const links = [...home.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(links).toEqual([appUrls.myDay, appUrls.workout]);
    expect(card(home, "Avra My Day").textContent).not.toContain("Not ready yet");
  });

  it("says when an app is not ready yet, and gives nothing to tap", () => {
    const pantry = card(renderHome(apps), "Family Pantry");
    expect(pantry.textContent).toContain("Not ready yet");
    expect(pantry.closest("a, button")).toBeNull();
    expect(pantry.querySelector("a, button")).toBeNull();
  });

  it("keeps the apps for grown-ups in their own group", () => {
    const groups = [...renderHome(apps).querySelectorAll("section")];
    expect(groups.map((group) => group.querySelector("h2")?.textContent)).toEqual(["For the family", "For grown-ups"]);
    expect(groups[1]?.querySelectorAll(".app-card")).toHaveLength(1);
    expect(groups[1]?.textContent).toContain("Avra Workout");
  });

  it("leaves out a group with no apps", () => {
    const family = apps.filter((app: AppEntry) => app.audience === "family");
    expect(renderHome(family).querySelectorAll("section")).toHaveLength(1);
  });

  it.each(locales)("shows every text in %s", (locale) => {
    setLocale(locale);
    const text = renderHome(apps).textContent ?? "";
    expect(text).toContain(t("home.intro"));
    expect(text).toContain(t("home.apps.examPractice.name"));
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
    ["escaping-letters", escapingLettersIcon],
  ])("shows the same icon as the %s app itself", (name, original) => {
    expect(iconCopies[`../public/app-icons/${name}.svg`]).toBe(original);
  });
});
