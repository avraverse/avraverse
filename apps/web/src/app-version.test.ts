import { describe, expect, it } from "vitest";
import worker from "../public/sw.js?raw";
import { MY_DAY_VERSION } from "./app-version";
import main from "./main.ts?raw";

describe("my day version number", () => {
  it("is a human version and matches the service worker cache", () => {
    expect(MY_DAY_VERSION).toMatch(/^v\d+$/);
    expect(worker).toContain(`const CACHE_NAME = "avraverse-my-day-${MY_DAY_VERSION}"`);
  });

  it("is passed to the stamp", () => {
    expect(main).toContain("renderBuildInfo(__BUILD_INFO__, appNames.myDay, MY_DAY_VERSION)");
  });
});
