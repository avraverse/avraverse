// @vitest-environment happy-dom

import { beforeEach, describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import source from "../../../../apps/workout/workout-progress.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

type ProgressApi = {
  STORAGE_KEY: string;
  SCHEMA_VERSION: number;
  MAX_AGE_MS: number;
  snapshot(input: Record<string, unknown>, now: number): Record<string, unknown> | null;
  parse(raw: string | null, now: number): Record<string, unknown> | null;
  restoredPhase(phase: string): string;
  save(storage: Storage, input: Record<string, unknown>, now: number): boolean;
  load(storage: Storage, now: number): Record<string, unknown> | null;
  clear(storage: Storage): void;
  fingerprint(segs: Array<Record<string, unknown>>): string;
};

const loadApi = (): ProgressApi => {
  new Function(source)();
  return (window as unknown as { WorkoutProgress: ProgressApi }).WorkoutProgress;
};

const running = {
  routine: "full",
  phase: "run",
  startIdx: 0,
  segIndex: 7,
  elapsedMs: 7 * 60_000 + 10_000,
  segElapsedMs: 10_000,
  totalMs: 30 * 60_000,
  segsFingerprint: "x",
  cfg: { swingSets: 30 },
  settings: { voice: { voiceOn: true } },
  session: { id: "s1", items: [{ kind: "swing", reps: 5 }] },
  doneSegs: [0, 1, 2],
  activeMs: 420_000,
};

describe("workout progress persistence", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("saves and restores a running workout paused-safe (force-update simulation)", () => {
    const api = loadApi();
    const t = 1_800_000_000_000;
    expect(api.save(localStorage, running, t)).toBe(true);
    // Simulate reload / service-worker swap: fresh read from storage only.
    const restored = api.load(localStorage, t + 45_000);
    expect(restored).toMatchObject({
      schemaVersion: 1,
      routine: "full",
      phase: "run",
      segIndex: 7,
      elapsedMs: running.elapsedMs,
      doneSegs: [0, 1, 2],
      activeMs: 420_000,
    });
    // Restore never auto-runs: update time must not eat workout minutes.
    expect(api.restoredPhase("run")).toBe("paused-run");
    expect(api.restoredPhase("prep")).toBe("paused-prep");
    expect(api.restoredPhase("paused-run")).toBe("paused-run");
  });

  it("saves paused state and prep state", () => {
    const api = loadApi();
    const t = 1_800_000_000_000;
    expect(api.snapshot({ ...running, phase: "paused-run" }, t)).toMatchObject({ phase: "paused-run" });
    expect(api.snapshot({ ...running, phase: "prep", elapsedMs: 3_000 }, t)).toMatchObject({ phase: "prep" });
  });

  it("never saves idle, done or finished workouts; reset clears", () => {
    const api = loadApi();
    const t = 1_800_000_000_000;
    expect(api.snapshot({ ...running, phase: "idle" }, t)).toBeNull();
    expect(api.snapshot({ ...running, phase: "done" }, t)).toBeNull();
    expect(api.snapshot({ ...running, elapsedMs: running.totalMs }, t)).toBeNull();
    api.save(localStorage, running, t);
    api.clear(localStorage);
    expect(api.load(localStorage, t)).toBeNull();
  });

  it("expires stale snapshots and discards corrupt or future-schema data", () => {
    const api = loadApi();
    const t = 1_800_000_000_000;
    api.save(localStorage, running, t);
    expect(api.load(localStorage, t + api.MAX_AGE_MS + 1)).toBeNull();
    expect(localStorage.getItem(api.STORAGE_KEY)).toBeNull();
    localStorage.setItem(api.STORAGE_KEY, "{not json");
    expect(api.load(localStorage, t)).toBeNull();
    localStorage.setItem(api.STORAGE_KEY, JSON.stringify({ schemaVersion: 99, phase: "run", routine: "full", savedAt: t, elapsedMs: 1 }));
    expect(api.load(localStorage, t)).toBeNull();
  });

  it("fingerprints the segment plan", () => {
    const api = loadApi();
    const a = api.fingerprint([{ secs: 60, big: 5 }, { k: "rest", secs: 30, big: "Rest" }]);
    const b = api.fingerprint([{ secs: 60, big: 6 }, { k: "rest", secs: 30, big: "Rest" }]);
    expect(a).not.toBe(b);
  });

  it("wires continuous save, restore and clear into the app, cache v21", () => {
    expect(html).toContain('<script src="workout-progress.js"></script>');
    expect(html).toContain("saveProgress(false)"); // tick, throttled
    expect(html).toContain("saveProgress(true)"); // transitions + pagehide
    expect(html).toContain("restoreProgress();");
    expect(html).toContain("Workout restored. Tap Resume when ready.");
    expect(html).toContain("phase = 'done'; clearProgress();");
    expect(html).toContain("$('reset').addEventListener('click', ()=> reset());");
    // History/settings store is a separate key and untouched by progress.
    expect(html).toContain("const SCHEMA = 1, STORE_KEY = 'avraverse.workout';");
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v21"');
    expect(worker).toContain('"/workout-progress.js"');
  });
});
