import { defineConfig } from "vitest/config";
import { readBuildInfo } from "../../scripts/build-info.mjs";

export default defineConfig({
  define: { __BUILD_INFO__: JSON.stringify(readBuildInfo()) },
  // Vitest empties CSS files by default; the design tests read the real ones.
  test: { css: true },
});
