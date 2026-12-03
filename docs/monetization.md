# Avraverse — Monetization model ("Khan × Toca")

> Decided 2026-11-27. Replaces the ads-based plan. Pair with `ROADMAP.md` and `CLAUDE.md`.
> Inspiration: **Khan Academy Kids** (non-profit, 100% free, donor-funded) and **Toca Boca** (no ads, one-time content packs).

## 1. Principles

1. **The core is free forever.** My Day, routines, rewards, the pantry and basic learning never sit behind a paywall. A family that can't pay gets everything it needs. *(Khan)*
2. **No ads. Ever.** This removes child-ad compliance work (DSA art. 28, GDPR art. 8, Directive 2005/29 Annex I pt 28), tracking SDKs, and ad mediation. *(Toca)*
3. **Optional one-time content packs** add fun, never core features or learning progress. *(Toca)*
4. **Donations and supporters** fund the free core. *(Khan)*
5. **Parents decide everything about money.** Prices, the store, donations and purchases all sit behind the parental gate. Kids never see prices or calls to buy.
6. **No dark patterns.** No loot boxes, no premium currency, no timers or energy to "skip", no "ask your parents" prompts, no subscriptions at launch.

## 2. Revenue streams

| Stream | What | When (phase) | Ops cost |
|---|---|---|---|
| **Donations** | Ko-fi / GitHub Sponsors / Buy Me a Coffee. One-off or monthly. Optional "fund this feature" tag tied to a roadmap item. | Phase 4 | Near zero (hosted) |
| **Supporters page** | Opt-in public list with date, badge, optional amount. In-app "Supporter" badge for the adult profile (cosmetic only). | Phase 4 | Near zero |
| **Content packs** | One-time purchases. Examples: themed character/sticker packs for My Day, recipe packs for Chef (e.g. "Argentine classics"), story worlds for Escaping Letters, celebration packs for the family constellation, extra voices. | Phase 6 | Low: packs are data (JSON + assets), no new code per pack |
| **Pay what you want** | Packs have a suggested price and a minimum; "unlock all packs" bundle at a fair price. | Phase 6 | Same as packs |
| **Later, only if needed** | Optional family plan **only** for costs that scale per family (e.g. large cloud storage for voice recordings). Never for core features. | Later | Depends |

## 3. Architecture impact

- `packages/monetization`
  - **Remove the ads design.** `AdProvider` and `<AdSlot>` are dropped. Keep a test that asserts no ad SDK is bundled.
  - `EntitlementService`: entitlements are a **set** per family group: `supporter`, `pack:<id>`, `bundle:all-packs`. Core features never check entitlements.
  - `PaymentProvider` port with adapters: `KofiWebhookAdapter` (donations, supporter badge), `MerchantOfRecordAdapter` (packs, see §4), later `PlayBillingAdapter` if the app ships on Google Play.
  - `ParentalGate` stays: required before store, donation links and settings.
- **Packs as content, not code:** `content/packs/<id>/manifest.json` (+ images, audio, i18n strings). The app loads a pack only if the family group owns it. Adding a pack = adding data + a price.
- **Webhooks** live in `apps/api` (Hono on Cloudflare Workers): verify signature → write entitlement to Supabase (RLS by family group).
- **Offline:** owned entitlements are cached in IndexedDB so packs keep working offline.

## 4. Low-ops payments and tax

- **Use a Merchant of Record** (e.g. Paddle or Lemon Squeezy) for packs: they handle EU VAT (OSS), invoices, refunds and chargebacks. Higher fee than raw Stripe, but almost no admin for a 1–2 person team.
- **Donations** go through Ko-fi / GitHub Sponsors first (Phase 4).
- **If the app ships on Google Play:** in-app digital goods must use Google Play Billing (15% fee for small developers). The web PWA can keep using the Merchant of Record.
- **Before selling anything:** check with a gestor about tax (autónomo / pluriactividad, VAT, whether donations count as income). Selling stays within the employer's written authorization (own consumer digital products), outside working hours.
- **EU consumer law:** digital content requires informing about the right of withdrawal and getting explicit consent to start delivery immediately. Draft lives in `legal/`.

## 5. Child-safety invariants (tests)

- Child mode never renders prices, store entry points or donation links.
- No purchase or external link opens without passing the parental gate.
- No network calls to ad or tracking domains (allow-list test).
- Packs never block progress in learning modules.

## 6. Roadmap changes

- Phase 4 (Community light): donations + supporters page + supporter badge (unchanged, now the main revenue).
- Phase 6: **content packs** replace "child-safe contextual ads". Premium-without-ads is removed (there are no ads).
- Later: optional family plan only for per-family scaling costs.

## 7. Success metrics (not money first)

- Families using My Day weekly; kids' enjoyment (ask them).
- Monthly donations ≥ monthly infra cost (target < 30 €/month) = sustainable.
- Packs: share of families who buy at least one pack, refund rate, complaints (target: none about kids pressuring parents).
