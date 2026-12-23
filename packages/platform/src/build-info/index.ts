export type BuildInfo = {
  /** Short id of the commit that was deployed. */
  readonly version: string;
  /** When it was deployed, as an ISO time in UTC. */
  readonly deployedAt: string;
};

/** "23 Dec 2026, 18:44", always in Spain time, summer or winter. */
export const formatDeployTime = (deployedAt: string): string =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(deployedAt));
