/*
 * The Three Tides — original crossover world pack (data only, versioned).
 *
 * Fabio decision 2026-12-30: one public world inspired by mechanics only.
 * Tide crews sailing an archipelago with bounties, veil villages training
 * inner-energy techniques with rank exams, and soul guides whose spirit
 * blades evolve. Every name, place, faction, power and image here is
 * original Avraverse work: no fan names, logos, characters or artwork.
 * The fan-recognition test applies: "feels like those stories" is good,
 * "that is literally X" is too close and gets renamed.
 *
 * Same shape as the Lantern Shore pack in ../domain.js, plus map nodes
 * (terrain + interactables), path abilities, dice rules and exam ranks.
 */
(function (global) {
  "use strict";

  var THREE_TIDES = {
    id: "three-tides",
    version: 1,
    title: "The Three Tides",
    tagline: "Three seas, one map. Sail it, train in it, guide the lost home.",
    ageGate: 18,
    inviteOnly: true,
    originalIp: true,
    masterPersona: {
      name: "The Cartographer",
      voice: "Dry, curious, map-obsessed. Proposes; never decides for players.",
    },
    stats: ["might", "flow", "spirit", "wits", "heart"],
    paths: [
      {
        id: "tide-crew",
        label: "Tide crew",
        blurb: "Sails the archipelago island to island; bounties, storms, found family.",
        bonus: "might",
        abilities: ["storm-sense", "boarding-leap", "crew-bond"],
      },
      {
        id: "veil-adept",
        label: "Veil adept",
        blurb: "Trains inner-energy techniques in a hidden village; rank exams decide standing.",
        bonus: "flow",
        abilities: ["veil-step", "energy-thread", "still-mind"],
      },
      {
        id: "soul-guide",
        label: "Soul guide",
        blurb: "Walks the shore between; a spirit blade that grows a name as trust deepens.",
        bonus: "spirit",
        abilities: ["guide-light", "blade-awakening", "ash-ward"],
      },
    ],
    // domain.js character creation reads `races`; paths are the races here.
    races: [
      { id: "tide-crew", label: "Tide crew", blurb: "Archipelago sailor.", bonus: "might" },
      { id: "veil-adept", label: "Veil adept", blurb: "Village-trained energy adept.", bonus: "flow" },
      { id: "soul-guide", label: "Soul guide", blurb: "Guide of lost souls.", bonus: "spirit" },
    ],
    factions: [
      { id: "free-tide-compact", label: "Free Tide Compact", blurb: "Crews who share charts and never sell a crewmate." },
      { id: "harbour-wardens", label: "Harbour Wardens", blurb: "Keep the ports, post the bounties, fear the open sea." },
      { id: "veil-villages", label: "Veil Villages", blurb: "Hidden settlements; exams, ranks, old rivalries." },
      { id: "shore-watch", label: "Shore Watch", blurb: "Soul guides on rotation; nobody crosses alone." },
    ],
    rooms: [
      { id: "gullmarket-port", label: "Gullmarket Port", blurb: "Bounty board, rope sellers, crews hiring.", map: { x: 12, y: 68, terrain: "port", interactables: ["bounty-board", "crew-ledger", "tide-bell"] } },
      { id: "sable-isle", label: "Sable Isle", blurb: "Black sand, buried charts, storms that remember names.", map: { x: 30, y: 82, terrain: "island", interactables: ["buried-chart", "storm-stone"] } },
      { id: "veil-village-ash", label: "Ash Veil Village", blurb: "Training yards behind a curtain of falling ash.", map: { x: 58, y: 30, terrain: "village", interactables: ["exam-gate", "training-posts", "energy-well"] } },
      { id: "exam-hollow", label: "Exam Hollow", blurb: "Where adepts prove rank before three silent judges.", map: { x: 66, y: 44, terrain: "arena", interactables: ["judges-bench", "rank-stone"] } },
      { id: "quiet-shore", label: "The Quiet Shore", blurb: "Souls arrive here; guides meet them with lit blades.", map: { x: 84, y: 74, terrain: "shore", interactables: ["arrival-lanterns", "name-wall"] } },
      { id: "blade-smithy", label: "Blade Smithy", blurb: "Spirit blades are named, mended and listened to here.", map: { x: 76, y: 58, terrain: "smithy", interactables: ["listening-anvil", "ember-trough"] } },
      { id: "cartographers-tower", label: "Cartographer's Tower", blurb: "The crossover table: every sea drawn on one map.", map: { x: 48, y: 56, terrain: "tower", interactables: ["great-map", "quest-table"] } },
    ],
    avatarRules: {
      palettes: ["#f4c95d", "#3e7cb1", "#c97b84", "#5b8a72", "#6b7fa3", "#d97b4f"],
      hairStyles: ["wave", "bun", "short", "braid", "mohawk", "bald"],
      outfits: ["crew-coat", "veil-wrap", "guide-cloak", "warden-uniform"],
      emblems: ["tide-knot", "veil-eye", "blade-star", "gull", "compass-rose"],
      backgrounds: ["port-dawn", "ash-fall", "quiet-shore", "storm-sea"],
    },
    dice: {
      defaultFaces: 20,
      allowedFaces: [4, 6, 8, 10, 12, 20, 100],
      note: "Quest or action sets the die; engine rolls and signs; stats the player nurtured set the modifier; damage, HP and XP are engine-calculated with an itemised breakdown.",
    },
    ranks: ["novice", "proven", "adept", "master", "tide-legend"],
    questTemplates: [
      {
        id: "bounty-of-the-gullmarket",
        kind: "quest",
        title: "The Gullmarket bounty",
        hook: "A chart-thief owes every crew in port. Bring the charts back, not a body.",
        stat: "might",
        reward: { embers: 14, item: "gullmarket chart" },
      },
      {
        id: "exam-of-ash",
        kind: "quest",
        title: "Exam of Ash",
        hook: "Cross the ash curtain without breaking your energy thread. Judges are watching.",
        stat: "flow",
        reward: { embers: 12, item: "ash rank cord" },
      },
      {
        id: "blade-without-a-name",
        kind: "quest",
        title: "A blade without a name",
        hook: "A new guide's spirit blade will not speak. Earn its trust on the Quiet Shore.",
        stat: "spirit",
        reward: { embers: 12, item: "first name etching" },
      },
      {
        id: "three-tides-table",
        kind: "aide",
        title: "The three tides table",
        hook: "Crew, adept and guide must agree one route on the great map. Nobody sails alone.",
        stat: "heart",
        reward: { embers: 8, item: "shared compass" },
      },
    ],
  };

  global.AvraThreeTides = THREE_TIDES;
  if (typeof module !== "undefined" && module.exports) module.exports = THREE_TIDES;
})(typeof window !== "undefined" ? window : globalThis);
