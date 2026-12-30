import { brand } from "@avraverse/platform/brand";
import { setLocale, startLocale } from "@avraverse/platform/i18n";
import { installUpdateBanner, renderBuildInfo } from "@avraverse/platform/ui";
import { HOME_VERSION } from "./app-version";

/**
 * The roadmap page is static HTML (crawlable, works without JS).
 * This only adds the shared version stamp, same pattern as every app.
 */
setLocale(startLocale(window.localStorage, navigator.languages));
document.querySelector("#version-stamp")?.append(renderBuildInfo(__BUILD_INFO__, brand.name, HOME_VERSION));
installUpdateBanner();
