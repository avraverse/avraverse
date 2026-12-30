import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { type Locale, saveLocale, setLocale, startLocale } from "@avraverse/platform/i18n";
import {
  browserLanguages,
  draftFromBrowser,
  loadProfile,
  saveProfile,
} from "@avraverse/platform/profile";
import { renderBuildInfo, renderContact, renderLanguageChoice } from "@avraverse/platform/ui";
import { HOME_VERSION } from "./app-version";
import { apps } from "./apps";
import { renderHome } from "./home";
import { renderProfileEditor } from "./profile";

const isLinksPath = (): boolean => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  return path === "/links";
};

const homeLocaleFromProfile = (language: string | undefined): Locale | undefined =>
  language === "en" || language === "es" ? language : undefined;

const mountHome = (): void => {
  const profile = loadProfile();
  const preferred = browserLanguages(navigator.languages, navigator.language);
  const locale =
    homeLocaleFromProfile(profile?.language) ?? startLocale(window.localStorage, preferred);
  if (profile && homeLocaleFromProfile(profile.language)) {
    saveLocale(window.localStorage, locale);
  }
  setLocale(locale);
  document.documentElement.lang = locale;
  document.title = brand.name;

  const logo = document.createElement("img");
  logo.src = logoUrl;
  logo.alt = "";
  logo.width = 96;
  logo.height = 96;

  const name = document.createElement("h1");
  name.textContent = brand.name;

  const header = document.createElement("header");
  header.className = "home-header";
  header.append(logo, name);

  const editor = renderProfileEditor(profile ?? draftFromBrowser(preferred), (draft) => {
    const saved = saveProfile(draft);
    const nextLocale = homeLocaleFromProfile(saved.language);
    if (nextLocale && nextLocale !== locale) {
      saveLocale(window.localStorage, nextLocale);
      window.location.reload();
    }
  });

  const chooseLanguage = (next: Locale): void => {
    saveLocale(window.localStorage, next);
    const current = loadProfile();
    if (current) saveProfile({ ...current, language: next });
    window.location.reload();
  };

  document
    .querySelector("#app")
    ?.append(
      header,
      editor.root,
      renderHome(apps),
      renderLanguageChoice(chooseLanguage),
      renderContact(brand.name, Math.random, { gate: false, socials: false, allLinks: false }),
      renderBuildInfo(__BUILD_INFO__, brand.name, HOME_VERSION),
    );

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
};

if (isLinksPath()) {
  void import("./links-main");
} else {
  mountHome();
}
