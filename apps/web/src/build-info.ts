import { type BuildInfo, formatDeployTime } from "@avraverse/platform/build-info";
import { t } from "@avraverse/platform/i18n";

export const renderBuildInfo = ({ version, deployedAt }: BuildInfo): HTMLElement => {
  const footer = document.createElement("footer");
  footer.className = "build-info";
  footer.textContent = t("buildInfo.version", { version, when: formatDeployTime(deployedAt) });
  return footer;
};
