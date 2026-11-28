import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          ALLOWED_ORIGINS: "http://localhost:3100",
          SHOWCASE_SERVICE_SECRET:
            "test-service-secret-with-at-least-thirty-two-characters",
          SHOWCASE_TICKET_SECRET:
            "test-room-secret-with-at-least-thirty-two-characters",
        },
      },
    }),
  ],
  test: { include: ["test/**/*.test.ts"], testTimeout: 15000 },
});
