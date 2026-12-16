import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    // Each step deploys as its own Worker, so earlier steps stay live for grading.
    name: "learn-mcp-step-01",
    entrypoint: "src/index.ts",
    // The day this step was created, in UTC. Node.js compatibility is on by
    // default from 2026-08-04, so no nodejs_compat flag is needed.
    compatibilityDate: "2026-12-11",
  },
});
