import { defineConfig } from "vitest/config";

// Each test file boots an in-memory PGlite (WASM Postgres) and applies every
// migration in beforeAll. On slow CI runners that exceeds Vitest's default
// 10s hook timeout (CI #280/#281: HookTimeoutError in pantry/helpers tests),
// so give hooks and tests room instead of flaking.
export default defineConfig({
  test: {
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
