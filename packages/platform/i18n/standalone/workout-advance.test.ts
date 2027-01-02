import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import worker from "../../../../apps/workout/sw.js?raw";

const between = (start: string, end: string) => {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`index.html no longer has "${start}" before "${end}"`);
  return html.slice(from, to);
};

type Seg = {
  secs: number;
  manual?: boolean;
  k?: string;
  big?: string;
  chip?: string;
  reps?: number;
  round?: number;
  moves?: string[];
  cue?: string;
};

type AdvanceHelpers = {
  DEFAULT_CUSTOM: { armsPace: string; armsMoveSec: number; armsVoiceCmd: boolean; armsEx: string[] };
  ARMS_POOL: string[][];
  normCustom(raw: unknown): {
    armsPace: string;
    armsMoveSec: number;
    armsVoiceCmd: boolean;
    armsRounds: number;
    armsReps: number;
    armsRestEx: number;
    armsRestRound: number;
    armsEx: string[];
  };
  makeArmsCircuit(
    rounds: number,
    reps: number,
    restEx: number,
    restRound: number,
    EX: string[][],
    pace: string,
    moveSec: number,
  ): Seg[];
  matchVoiceCommand(text: string): "advance" | "pause" | "skip" | null;
  voiceCommandAllowed(now: number, lastAt: number, speaking: boolean): boolean;
  timerLeftMs(now: number, startedAt: number, secs: number): number;
  kbTargetOf(segs: Seg[]): number;
  kbItemsOf(seg: Seg, i: number): { name: string; reps: number }[];
};

const helpers = new Function(
  `const tr = (text, params) => String(text).replace(/\\{(\\w+)\\}/g, (_, name) => (params && name in params ? String(params[name]) : ""));
   ${between("const DEFAULT_CUSTOM = {", "let CFG = ")}
   return {
     DEFAULT_CUSTOM, ARMS_POOL, normCustom, makeArmsCircuit, matchVoiceCommand,
     voiceCommandAllowed, timerLeftMs, kbTargetOf, kbItemsOf
   };`,
)() as AdvanceHelpers;

const armsEx = () => helpers.DEFAULT_CUSTOM.armsEx.map((name) => helpers.ARMS_POOL.find((row) => row[0] === name) as string[]);

const work = (segs: Seg[]) => segs.filter((seg) => seg.k === "kb");

describe("Arms & Core advance modes", () => {
  it("keeps the existing manual steps: one Done tap after each move", () => {
    const segs = helpers.makeArmsCircuit(2, 10, 0, 60, armsEx(), "manual", 25);
    expect(work(segs).map((seg) => seg.big)).toEqual(["Halo", "Curl", "Triceps", "Halo", "Curl", "Triceps"]);
    expect(work(segs).every((seg) => seg.manual && !seg.moves)).toBe(true);
    expect(segs.filter((seg) => seg.k === "rest")).toHaveLength(1);
  });

  it("groups Halo, Curl and Triceps into one tap per round", () => {
    const segs = helpers.makeArmsCircuit(2, 10, 15, 60, armsEx(), "round", 25);
    expect(work(segs)).toHaveLength(2);
    expect(work(segs)[0]?.moves).toEqual(["Halo", "Curl", "Triceps"]);
    expect(work(segs)[0]?.manual).toBe(true);
    expect(work(segs)[0]?.cue).toContain("Halo → Curl → Triceps");
    expect(work(segs)[0]?.cue).toContain("10 reps each");
    expect(segs.map((seg) => seg.k)).toEqual(["kb", "rest", "kb"]);
    expect(helpers.kbTargetOf(segs)).toBe(6);
    expect(helpers.kbItemsOf(work(segs)[0] as Seg, 0).map((item) => item.name)).toEqual(["Halo", "Curl", "Triceps"]);
  });

  it("builds auto-timer steps that count down each move from wall-clock time", () => {
    const segs = helpers.makeArmsCircuit(1, 10, 20, 60, armsEx(), "timer", 25);
    expect(work(segs).map((seg) => [seg.big, seg.secs, seg.manual])).toEqual([
      ["Halo", 25, false],
      ["Curl", 25, false],
      ["Triceps", 25, false],
    ]);
    expect(segs.filter((seg) => seg.k === "rest").map((seg) => seg.secs)).toEqual([20, 20]);
    const startedAt = 1_000_000;
    expect(helpers.timerLeftMs(startedAt, startedAt, 25)).toBe(25_000);
    expect(helpers.timerLeftMs(startedAt + 10_000, startedAt, 25)).toBe(15_000);
    expect(helpers.timerLeftMs(startedAt + 25_000, startedAt, 25)).toBe(0);
    expect(helpers.timerLeftMs(startedAt + 40_000, startedAt, 25)).toBe(0);
  });

  it("falls back to manual mode and clamps the timer length", () => {
    expect(helpers.normCustom({}).armsPace).toBe("manual");
    expect(helpers.normCustom({ armsPace: "nope", armsMoveSec: 3 }).armsMoveSec).toBe(10);
    expect(helpers.normCustom({ armsMoveSec: 400 }).armsMoveSec).toBe(120);
    expect(helpers.normCustom({ armsPace: "round", armsVoiceCmd: true })).toMatchObject({
      armsPace: "round",
      armsVoiceCmd: true,
    });
  });
});

describe("Arms & Core voice commands", () => {
  it("matches English and Spanish advance, pause and skip words", () => {
    for (const phrase of ["done", "Next!", "finished", "LISTO", "siguiente", "hecho", "ya"]) {
      expect(helpers.matchVoiceCommand(phrase), phrase).toBe("advance");
    }
    expect(helpers.matchVoiceCommand("please pause now")).toBe("pause");
    expect(helpers.matchVoiceCommand("pausa")).toBe("pause");
    expect(helpers.matchVoiceCommand("skip")).toBe("skip");
    expect(helpers.matchVoiceCommand("saltar")).toBe("skip");
    expect(helpers.matchVoiceCommand("halo curl")).toBeNull();
  });

  it("ignores commands while the app is speaking and during the cooldown", () => {
    expect(helpers.voiceCommandAllowed(5_000, 0, true)).toBe(false);
    expect(helpers.voiceCommandAllowed(5_000, 4_000, false)).toBe(false);
    expect(helpers.voiceCommandAllowed(5_700, 4_000, false)).toBe(true);
    expect(html).toContain("pauseListenForSpeech()");
    expect(html).toContain("speechBusy()");
    expect(html).toContain("stopVoiceCommands()");
  });
});

describe("Arms & Core advance settings", () => {
  it("stores the pace, timer and voice toggle with the other custom settings", () => {
    expect(html).toContain('id="armsPaceBar"');
    expect(html).toContain('data-open="arms"');
    expect(html).toContain('id="c-armsPace"');
    expect(html).toContain('id="s-armsVoiceCmd"');
    expect(html).toContain("setSetting('custom', Object.assign({}, CFG))");
    expect(html).toContain("armsPace: 'manual'");
    expect(html).toContain("arms: ['armsRounds','armsReps','armsRestEx','armsRestRound','armsEx','armsPace','armsMoveSec','armsVoiceCmd']");
    const saved = helpers.normCustom({ armsPace: "timer", armsMoveSec: 30, armsVoiceCmd: true });
    const backup = JSON.parse(JSON.stringify({ settings: { custom: saved } })) as {
      settings: { custom: { armsPace: string; armsMoveSec: number; armsVoiceCmd: boolean } };
    };
    expect(helpers.normCustom(backup.settings.custom)).toMatchObject({
      armsPace: "timer",
      armsMoveSec: 30,
      armsVoiceCmd: true,
    });
    expect(html).toContain("data: {sessions: STORE.data.sessions, settings: STORE.data.settings, extra: STORE.data.extra, legacy}");
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v34"');
  });
});

describe("Swings EMOM final round", () => {
  it("completes training instead of offering one more minute of rest", () => {
    expect(html).toContain("emom:true");
    expect(html).toContain("const isFinalEmom = isEmomWait && seg.emom && segIdx === R.segs.length - 1");
    expect(html).toContain("tr('Complete training ✓')");
    expect(html).toContain("if(i + 1 >= R.segs.length){ finish(); return; }");
  });
});
