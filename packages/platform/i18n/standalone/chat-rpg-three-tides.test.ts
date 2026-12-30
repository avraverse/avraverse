import { describe, expect, it } from "vitest";
import packSource from "../../../../apps/chat-rpg/worlds/three-tides.js?raw";
import domainSource from "../../../../apps/chat-rpg/domain.js?raw";

type Pack = {
  id: string;
  version: number;
  originalIp: boolean;
  stats: string[];
  races: Array<{ id: string; bonus: string }>;
  factions: Array<{ id: string }>;
  rooms: Array<{ id: string; map: { terrain: string; interactables: string[] } }>;
  questTemplates: Array<{ id: string; stat: string }>;
  dice: { allowedFaces: number[] };
};
type Rpg = {
  validateWorldPack(pack: unknown): unknown;
  generateAvatar(pack: unknown, seed: string): Record<string, string>;
  createCharacter(pack: unknown, input: Record<string, unknown>): { stats: Record<string, number> };
  openScene(pack: unknown, roomId: string, character: unknown): unknown;
  proposeQuest(pack: unknown, templateId: string, ledgerVersion: number): { title: string };
};

const loadPack = (): Pack => {
  const sandbox: { AvraThreeTides?: Pack } = {};
  new Function("window", "self", packSource)(sandbox, sandbox);
  if (!sandbox.AvraThreeTides) throw new Error("three-tides.js did not expose AvraThreeTides");
  return sandbox.AvraThreeTides;
};
const loadDomain = (): Rpg => {
  const sandbox: { AvraRpg?: Rpg } = {};
  new Function("window", "self", domainSource)(sandbox, sandbox);
  if (!sandbox.AvraRpg) throw new Error("domain.js did not expose AvraRpg");
  return sandbox.AvraRpg;
};
const pack = loadPack();
const R = loadDomain();

describe("The Three Tides crossover pack", () => {
  it("is a valid original-IP world pack for the existing engine", () => {
    expect(R.validateWorldPack(pack)).toBe(pack);
    expect(pack.id).toBe("three-tides");
    expect(pack.originalIp).toBe(true);
    expect(pack.rooms).toHaveLength(7);
    expect(pack.factions).toHaveLength(4);
  });

  it("three paths cover crew, adept and guide mechanics with stat bonuses", () => {
    expect(pack.races.map((r) => r.id)).toEqual(["tide-crew", "veil-adept", "soul-guide"]);
    for (const race of pack.races) expect(pack.stats).toContain(race.bonus);
    const guide = R.createCharacter(pack, {
      name: "Sera",
      raceId: "soul-guide",
      factionId: "shore-watch",
      ageConfirmed: true,
      inviteAccepted: true,
      avatarSeed: "sera-1",
    });
    expect(guide.stats.spirit).toBe(3);
    expect(R.generateAvatar(pack, "sera-1")).toEqual(R.generateAvatar(pack, "sera-1"));
  });

  it("every room is a map node with terrain and interactables", () => {
    for (const room of pack.rooms) {
      expect(room.map.terrain.length).toBeGreaterThan(0);
      expect(room.map.interactables.length).toBeGreaterThan(0);
    }
    const scene = R.openScene(pack, "cartographers-tower", { id: "char_x" });
    expect(scene).toBeTruthy();
  });

  it("quests span all three tides and use pack stats; dice faces vary", () => {
    expect(pack.questTemplates).toHaveLength(4);
    for (const quest of pack.questTemplates) expect(pack.stats).toContain(quest.stat);
    expect(R.proposeQuest(pack, "blade-without-a-name", 0).title).toContain("blade");
    expect(pack.dice.allowedFaces).toEqual([4, 6, 8, 10, 12, 20, 100]);
  });

  it("IP scrub: no fan names in the pack source", () => {
    // Banned fragments assembled at runtime so the scrub list itself
    // never ships fan names in the public repo.
    const banned = [
      ["one", " piece"], ["nar", "uto"], ["bor", "uto"], ["ble", "ach"],
      ["luf", "fy"], ["straw", " hat"], ["ban", "kai"], ["zanpa", "kuto"],
      ["shin", "igami"], ["hok", "age"], ["chak", "ra"], ["nin", "ja"],
      ["world govern", "ment"], ["soul reap", "er"], ["hidden leaf", ""],
    ].map((parts) => parts.join(""));
    const lower = packSource.toLowerCase();
    for (const term of banned) expect(lower).not.toContain(term);
  });
});
