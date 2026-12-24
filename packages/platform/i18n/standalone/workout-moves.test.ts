import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";

type Vec = [number, number, number];
type Pose = { kb: number; handWorld: number; lHand: Vec; rHand: Vec };
type Skeleton = Record<string, Vec>;
type Move = { p: number; low?: boolean; eval(u: number, cyc: number, rev: boolean): Pose };
type Custom = { mobEx: string[]; animalEx: string[]; animalSec: number; animalRest: number };

/** The workout is one static page, so its data and its pose maths are read from the script in it. */
const between = (start: string, end: string) => {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`index.html no longer has "${start}" before "${end}"`);
  return html.slice(from, to);
};
const app = new Function(
  `${between("const DEFAULT_CUSTOM = {", "let CFG = ")}
   ${between("const V = {", "/* Camera & interactive orbit state */")}
   return { DEFAULT_CUSTOM, normCustom, ANIMAL_POOL, ANIM, buildSkeleton };`,
)() as {
  DEFAULT_CUSTOM: Custom;
  normCustom(raw: unknown): Custom;
  ANIMAL_POOL: [string, string][];
  ANIM: Record<string, Move>;
  buildSkeleton(pose: Pose): Skeleton;
};

const names = app.ANIMAL_POOL.map(([name]) => name);
const frames = Array.from({ length: 48 }, (_, i) => i / 48);
const move = (name: string): Move => {
  const found = app.ANIM[name];
  if (!found) throw new Error(`${name} has no animation`);
  return found;
};
const joint = (skeleton: Skeleton, name: string): Vec => {
  const found = skeleton[name];
  if (!found) throw new Error(`The skeleton has no ${name}`);
  return found;
};
const poses = (name: string) => frames.map((u) => move(name).eval(u, u, false));

describe("Animal Moves", () => {
  it("starts with the qigong moves, then the yoga ones on the floor", () => {
    expect(app.DEFAULT_CUSTOM.animalEx).toEqual([
      "Lift the Sky",
      "Draw the Bow",
      "Wise Owl",
      "Flying Crane",
      "Cat and Cow",
      "Downward Dog",
      "Cobra",
      "Sleepy Mouse",
      "Quiet Breaths",
    ]);
  });

  it("only offers moves that exist, each with its own animation", () => {
    expect(names).toEqual(expect.arrayContaining(app.DEFAULT_CUSTOM.animalEx));
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((name) => !app.ANIM[name])).toEqual([]);
  });

  it("never uses a kettlebell, a jump or a deep squat", () => {
    expect(names.filter((name) => poses(name).some((pose) => pose.kb))).toEqual([]);
    for (const hard of ["Jumping Twists", "Monk Squats", "Cossack Squats", "Halo", "Press"]) {
      expect(names).not.toContain(hard);
    }
  });

  it("gives older saved settings the new routine and keeps their own", () => {
    const saved = app.normCustom({ mobEx: ["Arm Circles"], mobSec: 40 });
    expect(saved.mobEx).toEqual(["Arm Circles"]);
    expect(saved.animalEx).toEqual(app.DEFAULT_CUSTOM.animalEx);
    expect(saved.animalSec).toBe(app.DEFAULT_CUSTOM.animalSec);
  });

  it.each(app.DEFAULT_CUSTOM.animalEx)("%s keeps the whole body above the floor", (name) => {
    for (const pose of poses(name)) {
      for (const [part, at] of Object.entries(app.buildSkeleton(pose))) {
        if (/Hand|Elbow|Knee|Ankle|Toe|pel|chest|neck|^head$/.test(part)) {
          expect(at[1], `${name}: ${part}`).toBeGreaterThan(1.5);
        }
      }
    }
  });

  it.each(["Cat and Cow", "Downward Dog", "Cobra", "Sleepy Mouse"])("%s keeps both hands planted", (name) => {
    for (const pose of poses(name)) {
      expect(pose.handWorld).toBe(1);
      const skeleton = app.buildSkeleton(pose);
      for (const [side, wanted] of [["lHand", pose.lHand], ["rHand", pose.rHand]] as const) {
        const hand = joint(skeleton, side);
        expect(Math.hypot(...hand.map((v, i) => v - (wanted[i] ?? 0))), `${name}: ${side}`).toBeLessThan(1);
        expect(hand[1]).toBeLessThan(7);
      }
    }
  });

  it.each(app.DEFAULT_CUSTOM.animalEx)("%s moves slowly and without jerks", (name) => {
    const { p } = move(name);
    expect(p).toBeGreaterThanOrEqual(4);
    const skeletons = poses(name).map((pose) => app.buildSkeleton(pose));
    skeletons.forEach((now, i) => {
      const next = skeletons[(i + 1) % skeletons.length] as Skeleton;
      for (const part of ["pel", "head", "lHand", "rHand", "lAnkle", "rAnkle", "lKnee", "rKnee", "lElbow", "rElbow"]) {
        const a = joint(now, part);
        const step = Math.hypot(...joint(next, part).map((v, k) => v - (a[k] ?? 0)));
        // centimetres per second
        expect(step / (p / frames.length), `${name}: ${part}`).toBeLessThan(150);
      }
    });
  });
});
