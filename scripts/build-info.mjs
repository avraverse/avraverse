import { execSync } from "node:child_process";

/** The commit being built (Cloudflare Pages gives it; otherwise git) and the time of this build. */
export const readBuildInfo = () => ({
  version: (process.env.CF_PAGES_COMMIT_SHA || execSync("git rev-parse HEAD", { encoding: "utf8" }).trim()).slice(0, 7),
  deployedAt: new Date().toISOString(),
});
