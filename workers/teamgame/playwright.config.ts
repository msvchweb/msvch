import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 240000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:3190",
    viewport: { width: 1440, height: 950 },
    channel: process.env.TEAMGAME_BROWSER || undefined,
  },
  webServer:
    process.env.TEAMGAME_REUSE_LOCAL === "1"
      ? undefined
      : {
          command: "node e2e/server.mjs",
          url: "http://127.0.0.1:3190/teamgame",
          timeout: 150000,
          reuseExistingServer: false,
        },
});
