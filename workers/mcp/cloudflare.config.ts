import { defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "mcp",
    entrypoint: "./src/index.ts",
    compatibilityDate: "2026-12-26",
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  }),
});
