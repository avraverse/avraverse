import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse'],
  // The rules live in packages, outside this folder, as TypeScript source.
  transpilePackages: [
    '@avraverse/cooking',
    '@avraverse/family',
    '@avraverse/pantry',
    '@avraverse/shopping',
  ],
  turbopack: { root: path.join(__dirname, '../..') },
};

export default nextConfig;
