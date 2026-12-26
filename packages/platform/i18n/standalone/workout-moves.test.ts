import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";

type Vec = [number, number, number];
type Pose = {
  kb: number;
  horns: boolean;
  bodyGrip: boolean;
  spinePitch: number;
  handWorld: number;
  lHand: Vec;
  rHand: Vec;
  pelvis: Vec;
  torsoYaw: number;
  kbDir: Vec;
};
type Skeleton = Record<string, Vec>;
type Bell = { bodyGrip: boolean; kbGrip: Vec; kbBell: Vec; kbDirW: Vec };
type Move = { p: number; low?: boolean; eval(u: number, cyc: number, rev: boolean): Pose };
type Custom = { mobEx: string[]; animalEx: string[]; animalSec: number; animalRest: number; strengthEx: string[]; strengthRounds: number };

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
   return { DEFAULT_CUSTOM, normCustom, ANIMAL_POOL, STRENGTH_POOL, KB_POOL, ARMS_POOL, ANIM, buildSkeleton };`,
)() as {
  DEFAULT_CUSTOM: Custom;
  normCustom(raw: unknown): Custom;
  ANIMAL_POOL: [string, string][];
  STRENGTH_POOL: string[][];
  KB_POOL: string[][];
  ARMS_POOL: string[][];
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

describe("Full-Body Strength", () => {
  const strength = app.DEFAULT_CUSTOM.strengthEx;

  it("trains hips, legs, back and shoulders, in that order", () => {
    expect(strength).toEqual(["Deadlift", "Goblet Squat", "Bent-over Row", "Reverse Lunge", "Press"]);
  });

  it("offers the same exercises in every kettlebell routine, each with its own animation and letter", () => {
    const pool = app.STRENGTH_POOL.map(([name]) => name ?? "");
    expect(new Set(pool).size).toBe(pool.length);
    expect(new Set(app.STRENGTH_POOL.map(([, chip]) => chip)).size).toBe(pool.length);
    // R and r stand for the rests in the list of steps
    expect(app.STRENGTH_POOL.map(([, chip]) => chip)).not.toContain("R");
    expect(pool.filter((name) => !app.ANIM[name])).toEqual([]);
    for (const other of [app.KB_POOL, app.ARMS_POOL]) {
      expect(other.map(([name]) => name).sort()).toEqual([...pool].sort());
    }
  });

  it("gives older saved settings the new routine", () => {
    const saved = app.normCustom({ armsRounds: 4 });
    expect(saved.strengthEx).toEqual(strength);
    expect(saved.strengthRounds).toBe(app.DEFAULT_CUSTOM.strengthRounds);
  });

  it.each(strength)("%s holds the kettlebell with both hands, above the floor", (name) => {
    for (const pose of poses(name)) {
      expect(pose.kb).toBe(1);
      const skeleton = app.buildSkeleton(pose);
      const [left, right] = [joint(skeleton, "lHand"), joint(skeleton, "rHand")];
      expect(Math.hypot(...left.map((v, i) => v - (right[i] ?? 0)))).toBeLessThan(22);
      // The bottom of the bell is 26 cm from the grip
      const lowest = joint(skeleton, "kbGrip")[1] + Math.min(0, joint(skeleton, "kbDirW")[1]) * 26;
      expect(lowest, name).toBeGreaterThan(0);
      for (const part of ["lKnee", "rKnee", "lAnkle", "rAnkle"]) {
        expect(joint(skeleton, part)[1], `${name}: ${part}`).toBeGreaterThan(4);
      }
    }
  });

  it("brings the deadlift down to the floor, and keeps the back still in the row", () => {
    const grips = poses("Deadlift").map((pose) => joint(app.buildSkeleton(pose), "kbGrip")[1]);
    expect(Math.min(...grips)).toBeLessThan(33);
    expect(new Set(poses("Bent-over Row").map((pose) => pose.spinePitch)).size).toBe(1);
  });
});

const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const kneeAngle = (skeleton: Skeleton, side: "l" | "r") => {
  const hip = joint(skeleton, `${side}Hip`);
  const knee = joint(skeleton, `${side}Knee`);
  const ankle = joint(skeleton, `${side}Ankle`);
  const thigh = [hip[0] - knee[0], hip[1] - knee[1], hip[2] - knee[2]] as Vec;
  const shin = [ankle[0] - knee[0], ankle[1] - knee[1], ankle[2] - knee[2]] as Vec;
  const cosine = (thigh[0] * shin[0] + thigh[1] * shin[1] + thigh[2] * shin[2]) / (dist(hip, knee) * dist(ankle, knee));
  return (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
};

describe("Daily Mobility animations", () => {
  it.each([false, true])("Arm Circles sweep toward the chest and cross in front (backward=%s)", (rev) => {
    const samples = frames.map((u) => move("Arm Circles").eval(u, u, rev));
    const crossedInFront = samples.some((pose) =>
      pose.lHand[2] > 30 && pose.rHand[2] > 30 &&
      pose.lHand[1] > 0 && pose.rHand[1] > 0 &&
      pose.lHand[0] > pose.rHand[0] &&
      Math.abs(pose.lHand[0]) < 12 && Math.abs(pose.rHand[0]) < 12
    );
    expect(crossedInFront).toBe(true);

    const lowInFront = samples.filter((pose) => pose.lHand[1] < -10 && pose.lHand[2] > 12);
    expect(lowInFront.length).toBeGreaterThan(0);
    const gathered = lowInFront.reduce((best, pose) => (pose.lHand[1] + pose.rHand[1] < best.lHand[1] + best.rHand[1] ? pose : best));
    expect(Math.abs(gathered.lHand[0])).toBeLessThan(18);
    expect(Math.abs(gathered.rHand[0])).toBeLessThan(18);
    for (const pose of lowInFront) {
      expect(pose.lHand[2]).toBeGreaterThan(12);
      expect(pose.rHand[2]).toBeGreaterThan(12);
    }
  });

  it("Arm Swings bend the knees a little when the hands swing down", () => {
    const down = app.buildSkeleton(move("Arm Swings").eval(0, 0, false));
    const up = app.buildSkeleton(move("Arm Swings").eval(0.25, 0.25, false));
    expect(kneeAngle(down, "l")).toBeLessThan(kneeAngle(up, "l") - 18);
    expect(kneeAngle(down, "r")).toBeLessThan(kneeAngle(up, "r") - 18);
    expect(kneeAngle(down, "l")).toBeGreaterThan(125);
    expect(joint(down, "lKnee")[1]).toBeGreaterThan(4);
  });

  it("Ragdoll Twists snap the torso and let the arms follow through", () => {
    const early = move("Ragdoll Twists").eval(0.12, 0.12, false);
    const peak = move("Ragdoll Twists").eval(0.25, 0.25, false);
    const late = move("Ragdoll Twists").eval(0.42, 0.42, false);
    expect(Math.abs(early.torsoYaw)).toBeGreaterThan(0.7);
    expect(Math.abs(peak.torsoYaw)).toBeGreaterThan(0.85);
    // The chest is already turning back while the arms are still finishing the previous side.
    expect(Math.abs(late.torsoYaw)).toBeLessThan(Math.abs(peak.torsoYaw) - 0.05);
    expect(late.lHand[0]).toBeGreaterThan(0);
    expect(early.lHand[0]).toBeLessThan(-10);
  });
});

describe("Curl and Triceps kettlebell grip", () => {
  const others = ["swing", "Halo", "Press", "Deadlift", "Goblet Squat", "Bent-over Row", "Reverse Lunge"];

  it("cups the wide body on Curl and Triceps, and leaves the other bells on the handle", () => {
    for (const name of ["Curl", "Triceps"]) {
      for (const pose of poses(name)) {
        expect(pose.kb, name).toBe(1);
        expect(pose.bodyGrip, name).toBe(true);
        expect(pose.horns, name).toBe(false);
        expect(Math.abs(pose.lHand[0]), name).toBeGreaterThan(9);
        expect(Math.abs(pose.rHand[0]), name).toBeGreaterThan(9);
        const skeleton = app.buildSkeleton(pose);
        const bell = skeleton as Skeleton & Bell;
        expect(bell.bodyGrip, name).toBe(true);
        const left = joint(skeleton, "lHand");
        const right = joint(skeleton, "rHand");
        const hold = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2] as Vec;
        expect(dist(bell.kbBell, hold), `${name}: body`).toBeLessThan(1);
        expect(dist(left, right), `${name}: hands`).toBeGreaterThan(18);
      }
    }
    for (const name of others) {
      expect(poses(name).every((pose) => !pose.bodyGrip), name).toBe(true);
    }
  });

  it("keeps the Curl handle up while both hands stay on the body", () => {
    for (const pose of poses("Curl")) {
      const bell = app.buildSkeleton(pose) as Skeleton & Bell;
      expect(bell.kbDirW[1]).toBeLessThan(-0.85);
      expect(bell.kbGrip[1]).toBeGreaterThan(bell.kbBell[1] + 8);
      expect(bell.kbBell[1]).toBeGreaterThan(20);
    }
    const bottom = app.buildSkeleton(move("Curl").eval(0, 0, false)) as Skeleton & Bell;
    const top = app.buildSkeleton(move("Curl").eval(0.5, 0.5, false)) as Skeleton & Bell;
    expect(top.kbBell[1]).toBeGreaterThan(bottom.kbBell[1] + 25);
  });

  it("keeps the Triceps handle pointing down from lockout to behind the head", () => {
    for (const pose of poses("Triceps")) {
      const skeleton = app.buildSkeleton(pose);
      const bell = skeleton as Skeleton & Bell;
      expect(bell.kbDirW[1]).toBeGreaterThan(0.85);
      expect(bell.kbGrip[1]).toBeLessThan(bell.kbBell[1] - 8);
      expect(bell.kbBell[1]).toBeGreaterThan(joint(skeleton, "head")[1] - 20);
    }
    const lockoutSk = app.buildSkeleton(move("Triceps").eval(0, 0, false));
    const behindSk = app.buildSkeleton(move("Triceps").eval(0.5, 0.5, false));
    const lockout = lockoutSk as Skeleton & Bell;
    const behind = behindSk as Skeleton & Bell;
    expect(lockout.kbBell[1]).toBeGreaterThan(joint(lockoutSk, "head")[1] + 20);
    expect(behind.kbBell[2]).toBeLessThan(joint(behindSk, "head")[2] - 22);
    expect(behind.kbGrip[1]).toBeLessThan(behind.kbBell[1]);
  });
});
