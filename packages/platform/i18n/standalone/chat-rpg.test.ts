import { describe, expect, it } from "vitest";
import html from "../../../../apps/chat-rpg/index.html?raw";
import source from "../../../../apps/chat-rpg/domain.js?raw";
import manifest from "../../../../apps/chat-rpg/manifest.webmanifest?raw";
import sw from "../../../../apps/chat-rpg/sw.js?raw";
import storageSource from "../../../../apps/chat-rpg/storage.js?raw";
import icon from "../../../../apps/chat-rpg/icon.svg?raw";
import realmsI18n from "../../../../apps/chat-rpg/i18n.js?raw";
import realmsApp from "../../../../apps/chat-rpg/app.js?raw";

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
    expect(html).toContain("Avra Realms v9");
    expect(html).toContain('rel="manifest"');
    expect(JSON.parse(manifest).name).toBe("Avra Realms");
    expect(JSON.parse(manifest).short_name).toBe("Avra Realms");
    expect(JSON.parse(manifest).display).toBe("standalone");
    expect(JSON.parse(manifest).icons.length).toBeGreaterThan(0);
    expect(sw).toContain("avraverse-chat-rpg-v9");
    expect(sw).toContain("SKIP_WAITING");
    expect(html).toContain("version.js");
    expect(html).toContain("noindex");
    expect(html).toContain("Your Realms account");
    expect(html).toContain("Your player characters");
    expect(sw).toContain("/storage.js");
    expect(icon).toContain("Avra Realms — realm shield");
  });

  it("offers the nine shared languages with UI texts in each", () => {
    expect(html).toContain('id="ui-language"');
    expect(html).toContain('<option value="ko">한국어</option>');
    expect(html).toContain('<option value="ja">日本語</option>');
    expect(html).toContain('<option value="en-GB">English (UK)</option>');
    expect(sw).toContain('"/avra-i18n.js"');
    expect(sw).toContain('"/i18n.js"');
    const page: { AVRA_REALMS_MESSAGES?: Record<string, Record<string, string>> } = {};
    new Function("window", realmsI18n)(page);
    const messages = page.AVRA_REALMS_MESSAGES ?? {};
    const langs = ["es", "it", "fr", "de", "pt", "ko", "ja"];
    const keySets = langs.map((lang) => Object.keys(messages[lang] ?? {}).sort());
    for (const [i, lang] of langs.entries()) {
      expect(keySets[i], lang).toEqual(keySets[0]);
      expect(keySets[i]?.length ?? 0, lang).toBeGreaterThanOrEqual(100);
      for (const [text, translated] of Object.entries(messages[lang] ?? {})) {
        expect(translated.trim(), `${lang} ${text}`).not.toBe("");
        const ph = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        expect(ph(translated), `${lang} ${text}`).toEqual(ph(text));
      }
    }
    expect(messages["en-US"]?.["Invite code not recognised."]).toBe("Invite code not recognized.");
    expect(messages["en-GB"]).toEqual({});
    // Every tr("...") key in app.js and the page title is translated.
    for (const match of realmsApp.matchAll(/\btr\("([^"]+)"/g)) {
      expect(match[1] ? messages.es?.[match[1]] : undefined, match[1]).toBeDefined();
    }
  });

  it("keeps shared profile, Realms account and characters in separate storage", () => {
    type RealmsStore = {
      sharedProfile(storage: unknown, cookie: string): { nickname: string } | null;
      saveAccount(storage: unknown, input: Record<string, string>): { id: string };
      addCharacter(storage: unknown, accountId: string, character: Character): Character & { accountId: string };
      listCharacters(storage: unknown, accountId: string): Array<Character & { accountId: string }>;
    };
    const sandbox: { AvraRealmsStore?: RealmsStore } = {};
    new Function("window", storageSource)(sandbox);
    const store = sandbox.AvraRealmsStore as RealmsStore;
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    storage.setItem("avraverse.profile", JSON.stringify({ nickname: "Sunny Fox", avatar: "🦊", language: "es", saved: true }));
    expect(store.sharedProfile(storage, "")?.nickname).toBe("Sunny Fox");
    const account = store.saveAccount(storage, { displayName: "Fabio", language: "es", avatar: "🦊" });
    const maren = store.addCharacter(storage, account.id, makeCharacter());
    const second = store.addCharacter(storage, account.id, { ...makeCharacter(), id: "char_second", name: "Second" });
    expect(store.listCharacters(storage, account.id).map((c) => c.name)).toEqual(["Maren", "Second"]);
    expect(maren.accountId).toBe(account.id);
    expect(second.accountId).toBe(account.id);
    expect([...data.keys()].sort()).toEqual(["avra-realms.account.v1", "avra-realms.characters.v1", "avraverse.profile"]);
    expect(JSON.parse(data.get("avra-realms.account.v1") ?? "{}")).not.toHaveProperty("characters");
  });
});
