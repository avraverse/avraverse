# Pantry on Cloudflare Workers (OpenNext) — deploy proof

Pantry is Next.js 16, so it cannot go to Cloudflare Pages as static files.
It runs on **Cloudflare Workers** through the OpenNext adapter
(`@opennextjs/cloudflare`), like the other Avraverse apps run on Cloudflare.

## What this change adds

- `wrangler.jsonc` — Worker `avraverse-pantry`, `nodejs_compat`, static
  assets from `.open-next/assets`, self-reference service binding.
- `open-next.config.ts` — static-assets incremental cache. Pantry pages are
  dynamic (Supabase session per household) and nothing uses time-based ISR,
  so no R2 bucket is needed. Adding `revalidate` later means switching to
  the R2 incremental cache (see the comment in that file).
- `next.config.ts` — `initOpenNextCloudflareForDev()` for bindings in
  `next dev`; build stamp also reads `WORKERS_CI_COMMIT_SHA`.
- `public/_headers` — immutable caching for `/_next/static/*`.
- Scripts: `preview` (Workers runtime locally), `deploy`, `upload`,
  `cf-typegen`.
- Next.js `16.2.4` → `16.5.3`: adapter 1.21.x requires Next `>=16.5.2`
  (also closes the proxy duplicate-query-parameter hole fixed in 16.5.2).
  `src/proxy.ts` stays as is: Node.js middleware support in the adapter is
  experimental since 1.20.3 and prints a warning at build time. Retest the
  auth redirect after every adapter upgrade.

## Before the first deploy (Fabio sets every value himself)

No secret values live in this repo. Fabio sets them in Cloudflare:

1. **Supabase first.** Unpause/create the Supabase project, apply
   `supabase/migrations/`, turn on Google sign-in, and add
   `https://pantry.avraverse.app/auth/callback` to Supabase's redirect list.
   Without this the deployed app cannot log in or save.
2. **Build variables** (Workers Builds → Build variables and secrets, needed
   at build time because `NEXT_PUBLIC_*` is inlined):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
3. **Worker secrets** (Worker → Settings → Variables and Secrets):
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
   Generate the VAPID pair with `pnpm tsx scripts/generate-vapid-keys.ts`;
   never paste the private key into chat or the repo.
4. **Deploy**: from `apps/pantry`, `pnpm run deploy`. Or connect the repo
   in Workers Builds with root directory `apps/pantry`, build command
   `pnpm run build:cf`, deploy command
   `pnpm exec opennextjs-cloudflare deploy`.
   `build:cf` runs `next build`, then `scripts/flatten-standalone.mjs`
   (Next traces from the monorepo root, so standalone output nests under
   `apps/pantry`; OpenNext expects it at the standalone root), then the
   OpenNext build. Verified locally 2026-12-30: lockfile regenerated,
   `build:cf` completes and saves `.open-next/worker.js`.
5. **Domain**: attach custom domain `pantry.avraverse.app` to the Worker in
   the Cloudflare dashboard. No DNS record exists yet.

## Local check before merging

```bash
cd apps/pantry
pnpm install
cp .env.local.example .env.local   # fill in your own values
printf 'NEXTJS_ENV=development\n' > .dev.vars
pnpm run preview                   # Workers runtime, not next dev
```

Check: home page loads, Google login redirects back to `/auth/callback`,
an unauthenticated visit is redirected by `proxy.ts`, footer version stamp
shows the commit.
