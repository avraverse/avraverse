# Avra Realms — prototype v1

Proof-first MVP of Fabio's multi-world play-by-chat vision (2026-12-30), built
from the DDD design in the team topic T-27. **Draft only: not merged, not
deployed, local prototype account, no payments, no strangers.**

First world: **The Lantern Shore**, an original-inspired soul-guide afterlife
(closest to Fabio's Bleach SNJ craft, with original names, races, places and
powers). Public paid worlds are original-IP only; fan-named worlds stay
private, invite-only and free (Fabio decision, 2026-12-30).

Prototype invite code: `LANTERN-1` (a gate for the demo, not security).
Open `index.html` on a phone: confirm 18+, create a character, reroll the
avatar, enter rooms, post turns, whisper, roll a signed dice check, ask the
Harbour Master for a quest, approve it as the human, accept, resolve, and
watch the engine grant the reward into the world ledger.

## What is real in this prototype

- **DDD domain core** (`domain.js`, pure, no I/O): world pack as versioned
  data, character creation with 18+ and invite gates, seeded layered avatar
  generator (reproducible recipe, original shapes), rooms = places, turns and
  whispers, engine-signed dice/stat system lines (players cannot forge them —
  the SNJ bold-stats mechanic, modernised), quest lifecycle
  proposed → human-approved → accepted → resolved, append-only world ledger
  with provenance, rewards granted by the engine only.
- **Tests** (`packages/platform/i18n/standalone/chat-rpg.test.ts`): pack
  validation, avatar reproducibility, age/invite gates, signed-line tamper
  detection, quest lifecycle rules (Master cannot self-approve), reward
  granted once.
- **UI** (`index.html` + `app.js`): phone-first, local only; shared Avra profile pre-fills the Realms account, characters stored separately in their own list.

## What is deliberately not here yet

Accounts, realtime multiplayer, server-side signing, persistence, payments,
moderation tooling, second world pack, crossover passports, avatar asset
library beyond original SVG layers, Master AI calls (proposals are templates
reading the ledger version, so the approval flow is provable before any model
spends a cent).

## Which type of game? (Fabio's question, 2026-12-30)

| Type | How it plays | PROS | CONS | Verdict |
|---|---|---|---|---|
| Play by chat (live scenes) | Written turns in rooms, Masters award experience | Fabio's SNJ craft; writing quality is the game; signed stats anti-cheat | Needs people online together; moderation load | **Core** |
| Play by forum (async) | Long posts, days per scene | Deep writing, any timezone, cheap to run | Slow momentum; scenes stall | Borrow for aide missions |
| Play by Discord | Chat in someone else's app | Audience already there; free infra | No owned engine, stats, avatars or payments; platform risk | Discovery only, never the home |
| MUD (text commands) | Typed commands in a simulated world | Deep systems, automation | Steep learning curve; niche; heavy to build well | No |
| Browser game (clicks/map) | Visual map, buttons, timers | Easy onboarding; monetisable items | Loses the writing heart; asset cost | Later skin, not the core |

**Recommendation: hybrid.** Live play-by-chat scenes are the heart (rooms,
turns, signed checks, Master present). Async aide missions run between
sessions (forum-paced, Master proposes, human approves, engine rewards), so
the world moves even when friends are not online together. Discord only as a
doorbell/discovery channel pointing home. Crossover later imports character
passports between world packs; its Master reads every world ledger.

## Next decision (Fabio)

Merge this prototype as-is for phone proof, or hold until the 2027-01-07 gate
against Pantry P2 and the first-comment loop? Building the real thing
(accounts, realtime, server signing, moderation) is a January decision, not
part of this draft.
