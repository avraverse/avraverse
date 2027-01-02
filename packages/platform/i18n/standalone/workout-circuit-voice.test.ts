import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import spanish from "../../../../apps/workout/i18n/es.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

const between = (start: string, end: string) => {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`index.html no longer has "${start}" before "${end}"`);
  return html.slice(from, to);
};

type Seg = { k?: string; big?: string; reps?: number; round?: number; moves?: string[] };
type Plan = { kind: string; segs: Seg[] };

const helpers = new Function(
  `${between("/* CIRCUIT_VOICE_START */", "/* CIRCUIT_VOICE_END */")}
   return { isCircuitVoiceSeg, circuitVoiceText, circuitVoiceKeys, exerciseCueKey };`,
)() as {
  isCircuitVoiceSeg(seg: Seg | null, routine: Plan | null): boolean;
  circuitVoiceText(seg: Seg | null, nextSeg: Seg | null, translate?: (text: string, params?: Record<string, string | number>) => string): string;
  circuitVoiceKeys(seg: Seg | null, nextSeg: Seg | null): string[] | null;
  exerciseCueKey(name: string): string;
};

const page: { AVRA_WORKOUT_MESSAGES?: Record<string, Record<string, string>> } = {};
new Function("window", spanish)(page);
const es = page.AVRA_WORKOUT_MESSAGES?.es ?? {};

const translate = (text: string, params?: Record<string, string | number>) =>
  (es[text] ?? text).replace(/\{(\w+)\}/g, (_, name: string) => (params && name in params ? String(params[name]) : ""));

const arms: Plan = {
  kind: "reps",
  segs: [
    { k: "kb", big: "Halo", reps: 10 },
    { k: "rest", big: "Rest" },
    { k: "kb", big: "Curl", reps: 10 },
  ],
};
const strength: Plan = {
  kind: "reps",
  segs: [
    { k: "kb", big: "Deadlift", reps: 8 },
    { k: "kb", big: "Press", reps: 8 },
  ],
};

describe("Avra Workout circuit voice cues", () => {
  it("treats Arms & Core and Full-Body Strength as spoken circuit workouts", () => {
    expect(html).toContain("title: 'Arms & Core'");
    expect(html).toContain("title: 'Full-Body Strength'");
    expect(html).toContain("maybeSpeakCircuitCues(seg, i)");
    expect(html).toContain("function start(){\n  unlockSpeech();");
    expect(helpers.isCircuitVoiceSeg(arms.segs[0] ?? null, arms)).toBe(true);
    expect(helpers.isCircuitVoiceSeg(arms.segs[1] ?? null, arms)).toBe(true);
    expect(helpers.isCircuitVoiceSeg(strength.segs[1] ?? null, strength)).toBe(true);
    expect(helpers.isCircuitVoiceSeg({ big: "15" }, { kind: "reps", segs: [{ big: "15" }] })).toBe(false);
  });

  it("announces the starting exercise and the next one during rest", () => {
    expect(helpers.circuitVoiceText(arms.segs[0] ?? null, arms.segs[1] ?? null)).toBe("Halo, 10 reps");
    expect(helpers.circuitVoiceText(arms.segs[1] ?? null, arms.segs[2] ?? null)).toBe("Next: Curl");
    expect(helpers.circuitVoiceText(strength.segs[0] ?? null, strength.segs[1] ?? null)).toBe("Deadlift, 8 reps");
    expect(helpers.circuitVoiceText(strength.segs[1] ?? null, null)).toBe("Press, 8 reps");
  });

  it("announces a whole Arms & Core round when the moves are done together", () => {
    const round = { k: "kb", big: "Halo", reps: 10, round: 1, moves: ["Halo", "Curl", "Triceps"] };
    const rest = { k: "rest", big: "Rest" };
    expect(helpers.circuitVoiceText(round, rest)).toBe("Round 1: Halo, Curl, Triceps");
    expect(helpers.circuitVoiceText(rest, { ...round, round: 2 })).toBe("Next: Halo, Curl, Triceps");
    expect(helpers.circuitVoiceText(round, rest, translate)).toBe("Ronda 1: Halo, Curl, Tríceps");
  });

  it("uses the selected language for circuit announcements", () => {
    expect(helpers.circuitVoiceText(arms.segs[0] ?? null, arms.segs[1] ?? null, translate)).toBe("Halo, 10 reps");
    expect(helpers.circuitVoiceText(arms.segs[1] ?? null, arms.segs[2] ?? null, translate)).toBe("Siguiente: Curl");
    expect(es["{name}, {reps} reps"]).toBe("{name}, {reps} reps");
    expect(es["Next: {name}"]).toBe("Siguiente: {name}");
  });

  it("maps every announcement to recorded clips for 0-voice phones", () => {
    expect(helpers.circuitVoiceKeys(arms.segs[0] ?? null, arms.segs[1] ?? null)).toEqual(["ex-halo", "n10", "reps"]);
    expect(helpers.circuitVoiceKeys(arms.segs[1] ?? null, arms.segs[2] ?? null)).toEqual(["next", "ex-curl"]);
    const round = { k: "kb", big: "Halo", reps: 10, round: 2, moves: ["Halo", "Curl", "Triceps"] };
    expect(helpers.circuitVoiceKeys(round, null)).toEqual(["round", "n2", "ex-halo", "ex-curl", "ex-triceps"]);
    expect(helpers.circuitVoiceKeys({ big: "Wise Owl" }, null)).toEqual(["ex-wise-owl"]);
    expect(helpers.circuitVoiceKeys({ k: "rest", big: "Rest" }, { big: "Cobra" })).toEqual(["next", "ex-cobra"]);
    expect(helpers.exerciseCueKey("Bent-over Row")).toBe("ex-bent-over-row");
    expect(html).toContain("speakVoice(text, circuitVoiceKeys(seg, nextSeg))");
    expect(html).toContain("['switch']");
  });

  it("keeps circuit cues behind the Voice toggle and the Android-safe speaker", () => {
    const block = between("function maybeSpeakCircuitCues(seg, i){", "function mediaTitle()");
    expect(block).toContain("voicePrefs()");
    expect(block).toContain("prefs.voiceOn");
    expect(block).toContain("speechBusy()");
    expect(block).toContain("speakVoice(text,");
    expect(block).toContain("circuitVoiceText(seg, R.segs[i + 1], tr)");
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v35"');
  });
});
