import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Runs the tests inside workerd, the same runtime Cloudflare uses in
// production. `config: true` reads this step's cloudflare.config.ts.
export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
  test: {
    // The first test also starts the Worker in workerd, which can take more
    // than Vitest's default 5 seconds on a busy computer. 20 seconds still
    // catches a test that hangs.
    testTimeout: 20_000,
  },
});
