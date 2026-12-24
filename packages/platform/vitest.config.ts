import { defineConfig } from "vitest/config";

// Vitest empties CSS files by default; the theme tests read the real one.
export default defineConfig({ test: { css: true } });
