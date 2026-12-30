import { brand, withBrand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { setLocale, startLocale, t } from "@avraverse/platform/i18n";
import { loadProfile } from "@avraverse/platform/profile";
import { renderBuildInfo, renderLanguageChoice } from "@avraverse/platform/ui";
import { HOME_VERSION } from "./app-version";
import { renderLinksPage } from "./links";

export const mountLinksPage = (): void => {
  const profile = loadProfile();
  const locale =
    profile?.language === "en" || profile?.language === "es"
      ? profile.language
      : startLocale(window.localStorage, navigator.languages);
  setLocale(locale);
  document.documentElement.lang = locale;
  document.title = withBrand(t("links.pageTitle"));

  const description = document.querySelector('meta[name="description"]');
  description?.setAttribute("content", withBrand(t("links.description")));

  const logo = document.createElement("img");
  logo.src = logoUrl;
  logo.alt = "";
  logo.width = 96;
  logo.height = 96;

  const name = document.createElement("h1");
  name.textContent = brand.name;

  const title = document.createElement("p");
  title.className = "links-page__title";
  title.textContent = t("links.title");

  const header = document.createElement("header");
  header.className = "home-header";
  header.append(logo, name, title);

  const app = document.querySelector("#app");
  app?.replaceChildren(header, renderLinksPage(), renderLanguageChoice(), renderBuildInfo(__BUILD_INFO__, brand.name, HOME_VERSION));

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
};

mountLinksPage();
