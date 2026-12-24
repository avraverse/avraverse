import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse'],
  // The pantry rules live in packages/pantry, outside this folder, as TypeScript source.
  transpilePackages: ['@avraverse/pantry'],
  turbopack: { root: path.join(__dirname, '../..') },
};

export default nextConfig;
