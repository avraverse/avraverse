import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { type Locale, saveLocale, setLocale, startLocale } from "@avraverse/platform/i18n";
import {
  browserLanguages,
  draftFromBrowser,
  loadProfile,
  saveProfile,
} from "@avraverse/platform/profile";
import { installUpdateBanner, renderBuildInfo, renderContact, renderLanguageChoice } from "@avraverse/platform/ui";
import { HOME_VERSION } from "./app-version";
import { apps } from "./apps";
import { renderHome } from "./home";
import { renderProfileEditor } from "./profile";

const isLinksPath = (): boolean => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  return path === "/links";
};

const mountHome = (): void => {
  const profile = loadProfile();
  const preferred = browserLanguages(navigator.languages, navigator.language);
  // Profile language and Home language are the same shared registry, so any
  // of the nine profile locales is a Home language too.
  const locale = profile?.language ?? startLocale(window.localStorage, preferred);
  if (profile) saveLocale(window.localStorage, locale);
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
    const nextLocale = saved.language;
    if (nextLocale !== locale) {
      saveLocale(window.localStorage, nextLocale);
      window.location.reload();
    }
  }, profile !== null);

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
      renderHome(apps),
      editor.root,
      renderLanguageChoice(chooseLanguage),
      renderContact(brand.name, Math.random, { gate: false, socials: false, allLinks: false }),
      renderBuildInfo(__BUILD_INFO__, brand.name, HOME_VERSION),
    );

  installUpdateBanner();
};

if (isLinksPath()) {
  void import("./links-main");
} else {
  mountHome();
}

// React+Vite proof entry is main.tsx.
export {};
