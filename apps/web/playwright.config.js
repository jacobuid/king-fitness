import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://localhost:4173",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: {
    command: "node tests/serve.mjs",
    url: "http://localhost:4173/king-bootstrap/",
    reuseExistingServer: false,
  },
});
