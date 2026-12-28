import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { setLocale, startLocale } from "@avraverse/platform/i18n";
import { renderBuildInfo, renderContact, renderLanguageChoice } from "@avraverse/platform/ui";
import { apps } from "./apps";
import { renderHome } from "./home";

const isLinksPath = (): boolean => {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  return path === "/links";
};

const mountHome = (): void => {
  const locale = startLocale(window.localStorage, navigator.languages);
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

  document
    .querySelector("#app")
    ?.append(header, renderHome(apps), renderLanguageChoice(), renderContact(brand.name), renderBuildInfo(__BUILD_INFO__));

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
