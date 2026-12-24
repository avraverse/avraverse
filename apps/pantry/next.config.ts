import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse'],
  // The rules live in packages/family and packages/pantry, outside this folder, as TypeScript source.
  transpilePackages: ['@avraverse/family', '@avraverse/pantry'],
  turbopack: { root: path.join(__dirname, '../..') },
};

export default nextConfig;
