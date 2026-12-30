import { type BuildInfo, versionStamp } from "../build-info";
import { getLocale } from "../../i18n";

/** The line at the bottom of an app: name, version and when it was deployed, same format in every app. */
export const renderBuildInfo = (info: BuildInfo, appName: string, humanVersion?: string): HTMLElement => {
  const footer = document.createElement("footer");
  footer.className = "build-info";
  footer.textContent = versionStamp(appName, info, getLocale(), humanVersion);
  return footer;
};
