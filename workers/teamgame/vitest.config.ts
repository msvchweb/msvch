import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        unsafeEphemeralDurableObjects: true,
        bindings: {
          ALLOWED_ORIGINS: "http://localhost:3100",
          TEAMGAME_SECRET: "test-only-key-for-local-worker-testing",
        },
      },
    }),
  ],
  test: { include: ["test/**/*.test.ts"], testTimeout: 20000 },
});
