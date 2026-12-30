// Cloudflare Pages build command for apps/chat-rpg: writes the version and build time the footer shows.
import { writeFileSync } from "node:fs";
import { readBuildInfo } from "./build-info.mjs";

const info = readBuildInfo();
writeFileSync(
  new URL("../apps/chat-rpg/version.js", import.meta.url),
  `window.AVRA_BUILD = ${JSON.stringify(info)};\n`,
);
console.log(`apps/chat-rpg/version.js: ${info.version}, ${info.deployedAt}`);
