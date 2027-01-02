import { describe, expect, it } from "vitest";
import worker from "../public/sw.js?raw";
import { HOME_VERSION } from "./app-version";
import linksMain from "./links-main.ts?raw";
import main from "./main.tsx?raw";
import roadmapMain from "./roadmap-main.ts?raw";

describe("home version number", () => {
  it("is a human version and matches the service worker cache", () => {
    expect(HOME_VERSION).toMatch(/^v0\.\d+\.\d+$/);
    expect(worker).toContain(`const CACHE_NAME = "avraverse-home-v${HOME_VERSION.split(".")[1]}"`);
  });

  it("is passed to the stamp on home, links and roadmap", () => {
    for (const source of [main, linksMain, roadmapMain])
      expect(source).toContain("renderBuildInfo(__BUILD_INFO__, brand.name, HOME_VERSION)");
  });
});
