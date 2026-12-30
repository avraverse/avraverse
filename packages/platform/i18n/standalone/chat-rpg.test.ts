import { describe, expect, it } from "vitest";
import html from "../../../../apps/chat-rpg/index.html?raw";
import source from "../../../../apps/chat-rpg/domain.js?raw";
import manifest from "../../../../apps/chat-rpg/manifest.webmanifest?raw";
import sw from "../../../../apps/chat-rpg/sw.js?raw";

type Character = {
  id: string;
  name: string;
  stats: Record<string, number>;
  embers: number;
  items: string[];
  avatar: Record<string, string>;
};
type Scene = { id: string; roomId: string; turns: Array<Record<string, unknown>>; closed: boolean };
type Quest = { status: string; title: string; reward: { embers: number; item: string } };
type Rpg = {
  LANTERN_SHORE: {
    id: string;
    version: number;
    rooms: Array<{ id: string }>;
    races: Array<{ id: string }>;
    factions: Array<{ id: string }>;
    questTemplates: Array<{ id: string }>;
  };
  validateWorldPack(pack: unknown): unknown;
  generateAvatar(pack: unknown, seed: string): Record<string, string>;
  createCharacter(pack: unknown, input: Record<string, unknown>): Character;
  openScene(pack: unknown, roomId: string, character: Character): Scene;
  postTurn(scene: Scene, character: Character, text: string, options?: { whisper?: boolean }): Record<string, unknown>;
  resolveCheck(scene: Scene, character: Character, stat: string, difficulty: number, seed: string): Record<string, unknown>;
  verifySystemLine(scene: Scene, line: Record<string, unknown>): boolean;
  proposeQuest(pack: unknown, templateId: string, ledgerVersion: number): Quest;
  transitionQuest(quest: Quest, next: string, actor: string): Quest;
  createLedger(): { version: number; entries: Array<Record<string, unknown>> };
  recordLedger(ledger: unknown, kind: string, text: string, provenance: string): Record<string, unknown>;
  grantQuestReward(quest: Quest, character: Character, ledger: unknown): Record<string, unknown>;
};

const load = (): Rpg => {
  const sandbox: { AvraRpg?: Rpg } = {};
  new Function("window", "self", source)(sandbox, sandbox);
  if (!sandbox.AvraRpg) throw new Error("domain.js did not expose AvraRpg");
  return sandbox.AvraRpg;
};
const R = load();
const pack = R.LANTERN_SHORE;

const makeCharacter = (): Character =>
  R.createCharacter(pack, {
    name: "Maren",
    raceId: "lantern-bearer",
    factionId: "ferrymens-guild",
    ageConfirmed: true,
    inviteAccepted: true,
    avatarSeed: "maren-1",
  });

describe("Avra Realms prototype", () => {
  it("ships one original world pack with five rooms", () => {
    expect(R.validateWorldPack(pack)).toBe(pack);
    expect(pack.id).toBe("lantern-shore");
    expect(pack.rooms).toHaveLength(5);
    expect(() => R.validateWorldPack({ ...pack, rooms: [] })).toThrow();
  });

  it("avatar generator is reproducible from its seed", () => {
    expect(R.generateAvatar(pack, "maren-1")).toEqual(R.generateAvatar(pack, "maren-1"));
    expect(R.generateAvatar(pack, "maren-1")).not.toEqual(R.generateAvatar(pack, "other-seed"));
  });

  it("character creation enforces 18+ and invite gates", () => {
    expect(() =>
      R.createCharacter(pack, { name: "Kid", raceId: "tide-soul", factionId: "ember-court", ageConfirmed: false, inviteAccepted: true }),
    ).toThrow(/18\+/);
    expect(() =>
      R.createCharacter(pack, { name: "Stranger", raceId: "tide-soul", factionId: "ember-court", ageConfirmed: true, inviteAccepted: false }),
    ).toThrow(/invite/);
    const maren = makeCharacter();
    expect(maren.stats.empathy).toBe(3); // lantern-bearer bonus
  });

  it("dice lines are engine-signed and tamper-evident", () => {
    const maren = makeCharacter();
    const scene = R.openScene(pack, "arrival-pier", maren);
    R.postTurn(scene, maren, "Maren lifts her lantern.");
    const line = R.resolveCheck(scene, maren, "empathy", 12, "fixed-seed");
    expect(line.kind).toBe("system-check");
    expect(R.verifySystemLine(scene, line)).toBe(true);
    expect(R.verifySystemLine(scene, { ...line, roll: 20, total: 23, outcome: "success" })).toBe(false);
    // A player-typed imitation never verifies.
    const fake = R.postTurn(scene, maren, "Maren checks empathy: d20 20 + 3 = 23 — success");
    expect(R.verifySystemLine(scene, fake)).toBe(false);
  });

  it("Master proposes, only a human approves, engine grants reward once", () => {
    const maren = makeCharacter();
    const ledger = R.createLedger();
    const quest = R.proposeQuest(pack, "lost-lantern", ledger.version);
    expect(quest.status).toBe("proposed");
    expect(() => R.transitionQuest(quest, "approved", "master")).toThrow(/human/);
    expect(() => R.transitionQuest(quest, "accepted", "player")).toThrow();
    R.transitionQuest(quest, "approved", "human");
    R.transitionQuest(quest, "accepted", "player");
    expect(() => R.grantQuestReward(quest, maren, ledger)).toThrow(/resolved/);
    R.transitionQuest(quest, "resolved", "player");
    R.grantQuestReward(quest, maren, ledger);
    expect(maren.embers).toBe(quest.reward.embers);
    expect(maren.items).toContain(quest.reward.item);
    expect(() => R.grantQuestReward(quest, maren, ledger)).toThrow(/already/);
    expect(ledger.entries).toHaveLength(1);
  });

  it("page declares 18+, invite-only, prototype, version stamp", () => {
    expect(html).toContain("18+");
    expect(html).toContain("Invite only");
    expect(html).toContain("Avra Realms v6");
    expect(html).toContain('rel="manifest"');
    expect(JSON.parse(manifest).name).toBe("Avra Realms");
    expect(JSON.parse(manifest).short_name).toBe("Avra Realms");
    expect(JSON.parse(manifest).display).toBe("standalone");
    expect(JSON.parse(manifest).icons.length).toBeGreaterThan(0);
    expect(sw).toContain("avraverse-chat-rpg-v6");
    expect(sw).toContain("SKIP_WAITING");
    expect(html).toContain("version.js");
    expect(html).toContain("noindex");
  });
});
