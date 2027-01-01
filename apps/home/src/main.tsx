import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { brand } from "@avraverse/platform/brand";
import logoUrl from "@avraverse/platform/brand/logo.svg";
import { type Locale, saveLocale, setLocale, startLocale } from "@avraverse/platform/i18n";
import { browserLanguages, draftFromBrowser, loadProfile, saveProfile } from "@avraverse/platform/profile";
import { installUpdateBanner, renderBuildInfo, renderContact, renderLanguageChoice } from "@avraverse/platform/ui";
import { HOME_VERSION } from "./app-version";
import { apps } from "./apps";
import { renderHome } from "./home";
import { renderProfileEditor } from "./profile";

const isLinksPath = (): boolean => { const path = window.location.pathname.replace(/\/+$/, "") || "/"; return path === "/links"; };

function HomeApp() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const profile = loadProfile();
    const preferred = browserLanguages(navigator.languages, navigator.language);
    const locale = profile?.language ?? startLocale(window.localStorage, preferred);
    if (profile) saveLocale(window.localStorage, locale);
    setLocale(locale);
    document.documentElement.lang = locale;
    document.title = brand.name;
    const editor = renderProfileEditor(profile ?? draftFromBrowser(preferred), (draft) => {
      const saved = saveProfile(draft);
      if (saved.language !== locale) { saveLocale(window.localStorage, saved.language); window.location.reload(); }
    }, profile !== null);
    const chooseLanguage = (next: Locale): void => {
      saveLocale(window.localStorage, next);
      const current = loadProfile();
      if (current) saveProfile({ ...current, language: next });
      window.location.reload();
    };
    host.current?.replaceChildren(
      renderHome(apps), editor.root, renderLanguageChoice(chooseLanguage),
      renderContact(brand.name, Math.random, { gate: false, socials: false, allLinks: false }),
      renderBuildInfo(__BUILD_INFO__, brand.name, HOME_VERSION),
    );
    installUpdateBanner();
  }, []);
  return <><header className="home-header"><img src={logoUrl} alt="" width={96} height={96} /><h1>{brand.name}</h1></header><div ref={host} /></>;
}

if (isLinksPath()) void import("./links-main");
else {
  const root = document.querySelector("#app");
  if (root) createRoot(root).render(<HomeApp />);
}
