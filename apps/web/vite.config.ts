import { defineConfig } from "vite";
import { readBuildInfo } from "../../scripts/build-info.mjs";

export default defineConfig({
  define: { __BUILD_INFO__: JSON.stringify(readBuildInfo()) },
});
