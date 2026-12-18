import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    // Each step deploys as its own Worker, so earlier steps stay live for grading.
    name: "learn-mcp-step-02",
    entrypoint: "src/index.ts",
    // The day this step was created, in UTC. Node.js compatibility is on by
    // default from 2026-08-04, so no extra flag is needed.
    compatibilityDate: "2026-12-16",
    env: {
      // The Workers KV namespace that holds the notes. Locally, KV is simulated
      // on this computer, so development never touches the online notes.
      NOTES: bindings.kv({ id: "51e9f905bc644d169142a76992451ec3" }),
    },
  },
});
