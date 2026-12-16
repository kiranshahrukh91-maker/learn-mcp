import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

// Cloudflare's Vite plugin (2.0) reads cloudflare.config.ts and builds the
// Worker the way Cloudflare runs it. `cf dev` and `cf deploy` use this file.
export default defineConfig({
  plugins: [cloudflare()],
});
