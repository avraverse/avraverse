export type BuildInfo = {
  /** Short id of the commit that was deployed. */
  readonly version: string;
  /** When it was deployed, as an ISO time in UTC. */
  readonly deployedAt: string;
};

/** "23 Dec 2026, 18:44" in the given language ("en" is written the British way), always in Spain time, summer or winter. */
export const formatDeployTime = (deployedAt: string, locale = "en"): string =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(deployedAt));
