import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Runs the tests inside workerd, the same runtime Cloudflare uses in
// production. `config: true` reads this step's cloudflare.config.ts.
export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
});
