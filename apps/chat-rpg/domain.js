/*
 * Avra Chat RPG — domain core (DDD, pure, no I/O).
 *
 * One engine, many worlds: a world is data (a versioned world pack), never a
 * fork. This prototype ships one original-inspired world, "The Lantern Shore",
 * a soul-guide afterlife with original names, races, places and powers.
 * Fan-named worlds are never public or paid; paid features belong only to
 * original worlds (Fabio decision, 2026-12-30).
 *
 * Bounded contexts in this file:
 *   World pack   — places, races, factions, stats, avatar rules, Master persona
 *   Character    — sheet + reproducible avatar recipe (seeded, layered, original)
 *   Chat scene   — rooms = places, turns, whispers, engine-signed dice lines
 *   Quest/Story  — Master proposes, human approves, engine grants rewards
 *   Ledger       — append-only world facts with provenance
 *
 * Anti-cheat by construction (the Bleach SNJ bold-stats mechanic, modernised):
 * dice/stat lines are created only by the engine and carry a signature over
 * their contents; a player-typed line can never verify as a system line.
 */
(function (global) {
  "use strict";

  /* ---------- small deterministic helpers ---------- */

  function hashString(str) {
    // cyrb53: deterministic, dependency-free. Prototype signature only —
    // production signs server-side with a real key the client never sees.
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  function seededRandom(seed) {
    let state = Number.parseInt(hashString(String(seed)).slice(0, 8), 16) >>> 0;
    return function next() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
  }

  function fail(message) {
    throw new Error(message);
  }

  /* ---------- world pack (data, versioned) ---------- */

  var LANTERN_SHORE = {
    id: "lantern-shore",
    version: 1,
    title: "The Lantern Shore",
    tagline: "Guide new souls across the quiet water. Every lantern is a promise.",
    ageGate: 18,
    inviteOnly: true,
    masterPersona: {
      name: "The Harbour Master",
      voice: "Warm, brief, a little wry. Never decides for the players.",
    },
    stats: ["resolve", "empathy", "craft", "daring"],
    races: [
      { id: "lantern-bearer", label: "Lantern-bearer", blurb: "Carries a lit lantern for the newly arrived.", bonus: "empathy" },
      { id: "tide-soul", label: "Tide-soul", blurb: "Half of the sea, half of the shore; reads currents and moods.", bonus: "daring" },
      { id: "ash-keeper", label: "Ash-keeper", blurb: "Tends what remains, so nothing true is lost.", bonus: "resolve" },
    ],
    factions: [
      { id: "ferrymens-guild", label: "Ferrymen's Guild", blurb: "Rows the crossings, keeps the timetable of tides." },
      { id: "ember-court", label: "Ember Court", blurb: "Judges unfinished business with a kind, hot light." },
      { id: "quiet-archive", label: "Quiet Archive", blurb: "Files every life story where the right reader will find it." },
    ],
    rooms: [
      { id: "arrival-pier", label: "Arrival Pier", blurb: "New souls step off the mist boats, blinking." },
      { id: "lantern-market", label: "Lantern Market", blurb: "Trade memories, ribbons, and second chances." },
      { id: "quiet-archive-hall", label: "Quiet Archive Hall", blurb: "Shelves of lives, whispering in alphabetical order." },
      { id: "ember-steps", label: "Ember Steps", blurb: "Warm stone stairs where old grudges cool down." },
      { id: "crossing-gate", label: "Crossing Gate", blurb: "The last gate before the far shore. Lanterns only." },
    ],
    avatarRules: {
      palettes: ["#f4c95d", "#7fb5b5", "#c97b84", "#8a9a5b", "#6b7fa3", "#d9a05b"],
      hairStyles: ["wave", "bun", "short", "braid", "mohawk", "bald"],
      outfits: ["ferry-coat", "archive-robe", "ember-cloak", "market-apron"],
      emblems: ["lantern", "wave", "ember", "key", "feather"],
      backgrounds: ["pier-dawn", "market-dusk", "archive-green", "ember-night"],
    },
    questTemplates: [
      {
        id: "lost-lantern",
        kind: "quest",
        title: "The lantern that went out",
        hook: "A new soul arrived with a dark lantern. Relight it before the tide turns.",
        stat: "empathy",
        reward: { embers: 12, item: "ribbon of first light" },
      },
      {
        id: "misfiled-life",
        kind: "aide",
        title: "A life misfiled",
        hook: "Help the Archive re-shelve a story that keeps whispering the wrong name.",
        stat: "craft",
        reward: { embers: 6, item: "archive bookmark" },
      },
      {
        id: "grudge-on-the-steps",
        kind: "aide",
        title: "A grudge on the Ember Steps",
        hook: "Two old rivals share one bench and forty years of silence. Sit with them.",
        stat: "resolve",
        reward: { embers: 8, item: "cooling stone" },
      },
    ],
  };

  function validateWorldPack(pack) {
    if (!pack || typeof pack !== "object") fail("world pack must be an object");
    if (!pack.id || !pack.title) fail("world pack needs id and title");
    if (!Number.isInteger(pack.version) || pack.version < 1) fail("world pack version must be a positive integer");
    if (!Array.isArray(pack.rooms) || pack.rooms.length < 1) fail("world pack needs at least one room");
    var seen = {};
    pack.rooms.forEach(function (room) {
      if (!room.id || seen[room.id]) fail("room ids must be unique: " + room.id);
      seen[room.id] = true;
    });
    if (!Array.isArray(pack.stats) || pack.stats.length < 1) fail("world pack needs stats");
    return pack;
  }

  /* ---------- character + avatar generator ---------- */

  function generateAvatar(pack, seed) {
    var rand = seededRandom(pack.id + ":" + seed);
    var rules = pack.avatarRules;
    return {
      seed: String(seed),
      palette: pick(rand, rules.palettes),
      hair: pick(rand, rules.hairStyles),
      outfit: pick(rand, rules.outfits),
      emblem: pick(rand, rules.emblems),
      background: pick(rand, rules.backgrounds),
    };
  }

  function createCharacter(pack, input) {
    validateWorldPack(pack);
    if (!input || input.ageConfirmed !== true) fail("18+ confirmation required");
    if (pack.inviteOnly && input.inviteAccepted !== true) fail("invite required for this world");
    var name = String(input.name || "").trim();
    if (name.length < 2 || name.length > 40) fail("character name must be 2-40 characters");
    var race = pack.races.find(function (r) { return r.id === input.raceId; });
    if (!race) fail("unknown race: " + input.raceId);
    var faction = pack.factions.find(function (f) { return f.id === input.factionId; });
    if (!faction) fail("unknown faction: " + input.factionId);
    var stats = {};
    pack.stats.forEach(function (stat) { stats[stat] = 2; });
    stats[race.bonus] += 1;
    return {
      id: "char_" + hashString(pack.id + ":" + name.toLowerCase()).slice(0, 10),
      worldId: pack.id,
      packVersion: pack.version,
      name: name,
      raceId: race.id,
      factionId: faction.id,
      stats: stats,
      embers: 0,
      items: [],
      avatar: generateAvatar(pack, input.avatarSeed || name),
    };
  }

  /* ---------- chat scene + signed system lines ---------- */

  function openScene(pack, roomId, character) {
    var room = pack.rooms.find(function (r) { return r.id === roomId; });
    if (!room) fail("unknown room: " + roomId);
    return {
      id: "scene_" + hashString(pack.id + ":" + roomId + ":" + character.id).slice(0, 10),
      worldId: pack.id,
      roomId: room.id,
      participants: [character.id],
      turns: [],
      closed: false,
    };
  }

  function postTurn(scene, character, text, options) {
    if (scene.closed) fail("scene is closed");
    var body = String(text || "").trim();
    if (!body) fail("turn text is empty");
    if (body.length > 2000) fail("turn text is too long");
    var turn = {
      seq: scene.turns.length + 1,
      kind: "player",
      actorId: character.id,
      actorName: character.name,
      whisper: Boolean(options && options.whisper),
      text: body,
    };
    scene.turns.push(turn);
    return turn;
  }

  function signSystemLine(scene, line) {
    return hashString(
      [scene.id, line.seq, line.kind, line.actorId, line.stat, line.roll, line.modifier, line.total, line.outcome].join("|"),
    );
  }

  function resolveCheck(scene, character, stat, difficulty, rollSeed) {
    if (scene.closed) fail("scene is closed");
    if (!(stat in character.stats)) fail("unknown stat: " + stat);
    var rand = seededRandom(scene.id + ":" + (scene.turns.length + 1) + ":" + rollSeed);
    var roll = 1 + Math.floor(rand() * 20);
    var modifier = character.stats[stat];
    var total = roll + modifier;
    var line = {
      seq: scene.turns.length + 1,
      kind: "system-check",
      actorId: character.id,
      actorName: character.name,
      stat: stat,
      roll: roll,
      modifier: modifier,
      total: total,
      difficulty: difficulty,
      outcome: total >= difficulty ? "success" : "miss",
      text:
        character.name + " checks " + stat + ": d20 " + roll + " + " + modifier +
        " = " + total + " vs " + difficulty + " — " + (total >= difficulty ? "success" : "miss"),
    };
    line.signature = signSystemLine(scene, line);
    scene.turns.push(line);
    return line;
  }

  function verifySystemLine(scene, line) {
    if (!line || line.kind !== "system-check" || !line.signature) return false;
    return signSystemLine(scene, line) === line.signature;
  }

  /* ---------- quest lifecycle + ledger ---------- */

  function proposeQuest(pack, templateId, ledgerVersion) {
    var template = pack.questTemplates.find(function (t) { return t.id === templateId; });
    if (!template) fail("unknown quest template: " + templateId);
    return {
      id: "quest_" + hashString(pack.id + ":" + templateId + ":" + ledgerVersion).slice(0, 10),
      worldId: pack.id,
      templateId: template.id,
      kind: template.kind,
      title: template.title,
      hook: template.hook,
      stat: template.stat,
      reward: { embers: template.reward.embers, item: template.reward.item },
      status: "proposed",
      proposedBy: pack.masterPersona.name,
      readLedgerVersion: ledgerVersion,
    };
  }

  function transitionQuest(quest, next, actor) {
    var allowed = {
      proposed: ["approved", "rejected"],
      approved: ["accepted"],
      accepted: ["resolved"],
      rejected: [],
      resolved: [],
    };
    if (!allowed[quest.status] || allowed[quest.status].indexOf(next) === -1) {
      fail("quest cannot go from " + quest.status + " to " + next);
    }
    if ((next === "approved" || next === "rejected") && actor !== "human") {
      fail("only a human can approve or reject a Master proposal");
    }
    quest.status = next;
    return quest;
  }

  function createLedger() {
    return { version: 0, entries: [] };
  }

  function recordLedger(ledger, kind, text, provenance) {
    var entry = {
      version: ledger.version + 1,
      kind: kind,
      text: text,
      provenance: provenance || "engine",
    };
    ledger.entries.push(entry);
    ledger.version = entry.version;
    return entry;
  }

  function grantQuestReward(quest, character, ledger) {
    if (quest.status !== "resolved") fail("rewards are granted only for resolved quests");
    if (quest.rewardGranted) fail("reward already granted for this quest");
    quest.rewardGranted = true;
    character.embers += quest.reward.embers;
    character.items.push(quest.reward.item);
    return recordLedger(
      ledger,
      "reward",
      character.name + " received " + quest.reward.embers + " embers and " + quest.reward.item +
        " for \"" + quest.title + "\"",
      "engine:quest:" + quest.id,
    );
  }

  var api = {
    LANTERN_SHORE: LANTERN_SHORE,
    validateWorldPack: validateWorldPack,
    generateAvatar: generateAvatar,
    createCharacter: createCharacter,
    openScene: openScene,
    postTurn: postTurn,
    resolveCheck: resolveCheck,
    verifySystemLine: verifySystemLine,
    proposeQuest: proposeQuest,
    transitionQuest: transitionQuest,
    createLedger: createLedger,
    recordLedger: recordLedger,
    grantQuestReward: grantQuestReward,
    hashString: hashString,
  };

  global.AvraRpg = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
