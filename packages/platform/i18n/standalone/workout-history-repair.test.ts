import { describe, expect, it } from "vitest";
import html from "../../../../apps/workout/index.html?raw";
import source from "../../../../apps/workout/workout-history-repair.js?raw";
import worker from "../../../../apps/workout/sw.js?raw";

type Session = Record<string, unknown> & {
  id: string;
  routine: string;
  status: string;
  startedAt: string;
  endedAt: string;
  activeSec: number;
  segsDone: number;
  swingsDone: number;
  kbDone: number;
  kbReps: number;
  mergedFrom?: string[];
  items?: { i: number; name: string; kind: string; reps: number }[];
  statusOverride?: { from: string; to: string; at: string; by: string };
  countsCorrected?: string;
};
type Repair = {
  mergeMode(a: Session, b: Session): string | null;
  repairSessions(list: Session[]): { sessions: Session[]; merged: number };
};

const load = (): Repair => {
  const sandbox: { WorkoutHistoryRepair?: Repair } = {};
  new Function("window", "self", source)(sandbox, sandbox);
  if (!sandbox.WorkoutHistoryRepair) throw new Error("workout-history-repair.js did not expose WorkoutHistoryRepair");
  return sandbox.WorkoutHistoryRepair;
};
const repair = load();

const base = (over: Partial<Session>): Session => ({
  id: "s_x",
  routine: "swings",
  title: "Swings EMOM",
  status: "partial",
  startedAt: "2026-12-30T07:38:00.000Z",
  endedAt: "2026-12-30T07:44:00.000Z",
  activeSec: 364,
  segsTotal: 30,
  segsDone: 6,
  swingsTarget: 315,
  swingsDone: 31,
  kbTarget: 0,
  kbDone: 0,
  kbReps: 0,
  kbWeight: 12,
  items: [],
  ...over,
});

/* Fabio's exact split entries, 2026-12-30 (Europe/Madrid = UTC+1). */
const swingsPartial = base({ id: "s_swings_a" });
const swingsComplete = base({
  id: "s_swings_b",
  status: "completed",
  startedAt: "2026-12-30T07:44:00.000Z",
  endedAt: "2026-12-30T08:09:00.000Z",
  activeSec: 24 * 60,
  segsDone: 24,
  swingsDone: 284,
});
const arms = (over: Partial<Session>): Session =>
  base({
    routine: "arms",
    title: "Arms & Core",
    segsTotal: 30,
    segsDone: 7,
    swingsTarget: 0,
    swingsDone: 0,
    kbTarget: 30,
    kbDone: 7,
    kbReps: 70,
    ...over,
  });
const armsPartial = arms({
  id: "s_arms_a",
  startedAt: "2026-12-30T08:10:00.000Z",
  endedAt: "2026-12-30T08:18:00.000Z",
  activeSec: 7 * 60 + 31,
});
const armsComplete = arms({
  id: "s_arms_b",
  status: "completed",
  startedAt: "2026-12-30T08:18:00.000Z",
  endedAt: "2026-12-30T08:30:00.000Z",
  activeSec: 10 * 60 + 1,
});

describe("Avra Workout history repair", () => {
  it("merges Fabio's split Swings entries into one Complete 315", () => {
    const { sessions, merged } = repair.repairSessions([swingsComplete, swingsPartial]);
    expect(merged).toBe(1);
    expect(sessions).toHaveLength(1);
    const s = sessions[0]!;
    expect(s.status).toBe("completed");
    expect(s.swingsDone).toBe(315); /* 31 + 284, not double-counted */
    expect(s.startedAt).toBe("2026-12-30T07:38:00.000Z"); /* 08:38 Madrid */
    expect(s.endedAt).toBe("2026-12-30T08:09:00.000Z"); /* 09:09 Madrid */
    expect(s.activeSec).toBe(364 + 24 * 60);
    expect(s.mergedFrom).toEqual(["s_swings_a", "s_swings_b"]);
  });

  it("merges Fabio's duplicate Arms entries without doubling reps", () => {
    const { sessions, merged } = repair.repairSessions([armsComplete, armsPartial]);
    expect(merged).toBe(1);
    expect(sessions).toHaveLength(1);
    const s = sessions[0]!;
    expect(s.status).toBe("completed");
    expect(s.kbReps).toBe(70); /* duplicate snapshot: max, never 70 + 70 */
    expect(s.kbDone).toBe(7);
    expect(s.segsDone).toBe(7);
    expect(s.startedAt).toBe("2026-12-30T08:10:00.000Z");
    expect(s.endedAt).toBe("2026-12-30T08:30:00.000Z");
    expect(s.activeSec).toBe(7 * 60 + 31 + 10 * 60 + 1);
  });

  it("recalculates totals from repaired sessions with no double count", () => {
    const mobility = base({
      id: "s_mob",
      routine: "mobility",
      title: "Daily Mobility",
      status: "completed",
      startedAt: "2026-12-30T07:25:00.000Z",
      endedAt: "2026-12-30T07:34:00.000Z",
      segsDone: 10,
      swingsTarget: 0,
      swingsDone: 0,
    });
    const { sessions } = repair.repairSessions([armsComplete, armsPartial, swingsComplete, swingsPartial, mobility]);
    expect(sessions).toHaveLength(3);
    expect(sessions.filter((s) => s.status === "completed")).toHaveLength(3);
    expect(sessions.filter((s) => s.status === "partial")).toHaveLength(0);
    expect(sessions.reduce((t, s) => t + s.swingsDone, 0)).toBe(315);
    /* Idempotent: repairing again changes nothing. */
    expect(repair.repairSessions(sessions).merged).toBe(0);
  });

  it("never merges two genuine workouts", () => {
    const done1 = base({ id: "a", status: "completed", swingsDone: 315, segsDone: 30 });
    const done2 = base({
      id: "b",
      status: "completed",
      startedAt: "2026-12-30T07:45:00.000Z",
      endedAt: "2026-12-30T08:15:00.000Z",
      swingsDone: 315,
      segsDone: 30,
    });
    expect(repair.mergeMode(done1, done2)).toBeNull(); /* both Complete */
    const later = base({
      id: "c",
      status: "completed",
      startedAt: "2026-12-30T09:44:00.000Z",
      endedAt: "2026-12-30T10:09:00.000Z",
      swingsDone: 284,
      segsDone: 24,
    });
    expect(repair.mergeMode(swingsPartial, later)).toBeNull(); /* 3h gap */
    const other = base({ id: "d", routine: "mobility", status: "completed" });
    expect(repair.mergeMode(swingsPartial, other)).toBeNull(); /* different routine */
    const heavier = base({
      id: "e",
      status: "completed",
      startedAt: "2026-12-30T07:44:00.000Z",
      endedAt: "2026-12-30T08:09:00.000Z",
      swingsDone: 284,
      segsDone: 24,
      kbWeight: 16,
    });
    expect(repair.mergeMode(swingsPartial, heavier)).toBeNull(); /* different weight */
  });

  it("v27 screenshot: merged Arms 140/14 with offset indices corrects to 70/7", () => {
    const names = ["Halo", "Curl", "Triceps", "Halo", "Curl", "Triceps", "Halo"];
    const items = names.map((name, i) => ({ i, name, kind: "kb", reps: 10 }))
      .concat(names.map((name, i) => ({ i: i + 7, name, kind: "kb", reps: 10 })));
    const mergedArms = arms({
      id: "s_arms_a", status: "completed",
      startedAt: "2026-12-30T08:10:00.000Z", endedAt: "2026-12-30T08:30:00.000Z",
      activeSec: 17 * 60 + 32, segsDone: 14, kbDone: 14, kbReps: 140,
      mergedFrom: ["s_arms_a", "s_arms_b"], items,
    } as Partial<Session>);
    const { sessions } = repair.repairSessions([mergedArms]);
    expect(sessions[0]!.kbReps).toBe(70);
    expect(sessions[0]!.kbDone).toBe(7);
    expect(sessions[0]!.segsDone).toBe(7);
    expect(sessions[0]!.status).toBe("completed");
    /* Idempotent: never halves twice. */
    expect(repair.repairSessions(sessions).sessions[0]!.kbReps).toBe(70);
  });

  it("v28 screenshot: Arms 140/14 interleaved duplicates correct to 70/7", () => {
    const names = ["Halo", "Curl", "Triceps", "Halo", "Curl", "Triceps", "Halo"];
    /* Fabio's phone shape: duplicates interleaved by shared segment index,
       segsDone not equal to item count, v27 correction missed it. */
    const items = names.flatMap((name, i) => [
      { i, name, kind: "kb", reps: 10 }, { i, name, kind: "kb", reps: 10 },
    ]);
    const mergedArms = arms({
      id: "s_arms_a", status: "completed",
      startedAt: "2026-12-30T08:10:00.000Z", endedAt: "2026-12-30T08:30:00.000Z",
      activeSec: 17 * 60 + 32, segsDone: 14, kbDone: 14, kbReps: 140,
      mergedFrom: ["s_arms_a", "s_arms_b"], mergeMode: "max", items,
    } as Partial<Session>);
    const { sessions } = repair.repairSessions([mergedArms]);
    expect(sessions[0]!.kbReps).toBe(70);
    expect(sessions[0]!.kbDone).toBe(7);
    expect(sessions[0]!.segsDone).toBe(7);
    expect(repair.repairSessions(sessions).sessions[0]!.kbReps).toBe(70);
  });

  it("v28: max-merge counts halve even without usable items; sum merge untouched", () => {
    const noItems = arms({ id: "s_arms_a", status: "completed", segsDone: 14, kbDone: 14, kbReps: 140,
      mergedFrom: ["s_arms_a", "s_arms_b"], mergeMode: "max", items: [] } as Partial<Session>);
    expect(repair.repairSessions([noItems]).sessions[0]!.kbReps).toBe(70);
    const summed = arms({ id: "s_arms_c", status: "completed", segsDone: 14, kbDone: 14, kbReps: 140,
      mergedFrom: ["s_arms_c", "s_arms_d"], mergeMode: "sum", items: [] } as Partial<Session>);
    expect(repair.repairSessions([summed]).sessions[0]!.kbReps).toBe(140);
  });

  it("v27 future duplicate merge keeps max items, never unions to double", () => {
    const names = ["Halo", "Curl", "Triceps", "Halo", "Curl", "Triceps", "Halo"];
    const a = arms({ id: "s_arms_a", startedAt: "2026-12-30T08:10:00.000Z", endedAt: "2026-12-30T08:18:00.000Z",
      items: names.map((name, i) => ({ i, name, kind: "kb", reps: 10 })) } as Partial<Session>);
    const b = arms({ id: "s_arms_b", status: "completed", startedAt: "2026-12-30T08:18:00.000Z", endedAt: "2026-12-30T08:30:00.000Z",
      items: names.map((name, i) => ({ i: i + 7, name, kind: "kb", reps: 10 })) } as Partial<Session>);
    const { sessions } = repair.repairSessions([b, a]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.kbReps).toBe(70);
    expect(sessions[0]!.kbDone).toBe(7);
  });

  it("v27 manual status override is never merged over or reverted", () => {
    const toggled = { ...swingsPartial, status: "completed",
      statusOverride: { from: "partial", to: "completed", at: "2026-12-30T09:31:00.000Z", by: "manual" } } as Session;
    expect(repair.mergeMode(toggled, swingsComplete)).toBeNull();
    const { sessions, merged } = repair.repairSessions([swingsComplete, toggled]);
    expect(merged).toBe(0);
    expect(sessions).toHaveLength(2);
    expect(sessions.find((s) => s.id === toggled.id)!.status).toBe("completed");
  });

  it("v27 history delete with confirmation, undo, and status toggle are wired", () => {
    expect(html).toContain("function deleteSession(id)");
    expect(html).toContain("appConfirm(tr('Delete this workout from history? {what}'");
    expect(html).toContain("function undoDelete()");
    expect(html).toContain('id="hundoBtn"');
    expect(html).toContain("function toggleSessionStatus(id)");
    expect(html).toContain("appConfirm(tr('Mark this workout as {status}? {what}'");
    expect(html).toContain("statusOverride = {from: s.status, to: next");
    expect(html).toContain("tr('Mark Partial')");
    expect(html).toContain("tr('Mark Complete')");
    expect(html).toContain("tr('Delete')");
    /* v28: status pill itself is the swap control; bin icon delete. */
    expect(html).toContain('<button type="button" class="badge"></button>');
    expect(html).toContain("badge.addEventListener('click', ()=> toggleSessionStatus(s.id))");
    expect(html).toContain("badge.setAttribute('aria-label', swapLabel");
    expect(html).toContain('M4 7h16M9 7V4h6v3'); /* bin/trash icon */
    expect(html).toContain("del.setAttribute('aria-label', tr('Delete')");
  });

  it("is wired into load, import and finish, and restore keeps the session id", () => {
    expect(html).toContain('<script src="workout-history-repair.js"></script>');
    expect(html).toContain("repair.repairSessions(out.data.sessions)");
    expect(html).toContain("STORE.data.sessions = repair.repairSessions(STORE.data.sessions).sessions");
    /* Progress snapshot carries cur, restore reuses it: same history id. */
    expect(html).toContain("session: cur ? Object.assign({}, cur) : null");
    expect(html).toContain("cur = saved.session || null");
    expect(worker).toContain('"/workout-history-repair.js"');
    expect(worker).toContain('const CACHE_NAME = "avraverse-workout-v32"');
  });
});
