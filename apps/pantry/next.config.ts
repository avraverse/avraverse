import path from "node:path";
import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  output: 'standalone',
  // No next/image usage; unoptimized keeps sharp (native) out of the
  // Workers bundle, where it cannot run.
  images: { unoptimized: true },
  serverExternalPackages: ['pdf-parse'],
  // The rules live in packages, outside this folder, as TypeScript source.
  transpilePackages: [
    '@avraverse/cooking',
    '@avraverse/family',
    '@avraverse/pantry',
    '@avraverse/platform',
    '@avraverse/shopping',
  ],
  turbopack: { root: path.join(__dirname, '../..') },
  // Version stamp, same format as every Avraverse app (docs/version-stamps.md).
  env: {
    NEXT_PUBLIC_BUILD_VERSION: (
      process.env.CF_PAGES_COMMIT_SHA ||
      process.env.WORKERS_CI_COMMIT_SHA ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      'dev'
    ).slice(0, 7),
    NEXT_PUBLIC_BUILD_AT: new Date().toISOString(),
  },
};

export default nextConfig;

// Cloudflare bindings during `next dev` (OpenNext adapter).
initOpenNextCloudflareForDev();
