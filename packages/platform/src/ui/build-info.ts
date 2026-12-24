import { type BuildInfo, formatDeployTime } from "../build-info";
import { getLocale, t } from "../../i18n";

/** The line at the bottom of an app: its version and when it was deployed. */
export const renderBuildInfo = ({ version, deployedAt }: BuildInfo): HTMLElement => {
  const footer = document.createElement("footer");
  footer.className = "build-info";
  footer.textContent = t("buildInfo.version", { version, when: formatDeployTime(deployedAt, getLocale()) });
  return footer;
};
