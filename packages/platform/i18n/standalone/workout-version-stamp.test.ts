import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import es from "../../../../apps/workout/i18n/es.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

describe("workout version stamp", () => {
  it("shows the human version number, matching the cache version", () => {
    const appVersion = html.match(/const APP_VERSION = '(v0\.\d+\.\d+)'/)?.[1];
    expect(appVersion).toBeTruthy();
    expect(worker).toContain(`const CACHE_NAME = "avraverse-workout-v${appVersion?.split(".")[1]}"`);
    expect(html).toContain(
      "Avra Workout {appVersion} · Version {version} · Last updated {when} (Spain time)",
    );
    expect(es).toContain("Avra Workout {appVersion} · Versión {version}");
  });
});
