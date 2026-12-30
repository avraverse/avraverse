import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

// Pantry pages are dynamic (Supabase auth/session per household); nothing uses
// time-based ISR revalidation, so the read-only static-assets incremental
// cache is enough and no R2 bucket is needed. If a page ever adds
// `revalidate`, switch to the R2 incremental cache + DO queue (OpenNext
// caching docs) and add the NEXT_INC_CACHE_R2_BUCKET binding to wrangler.jsonc.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
