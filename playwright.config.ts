import { defineConfig } from "@playwright/test";
export default defineConfig({
  testIgnore: ["production.spec.ts", "aperm2-pwa.spec.ts"],
  testDir: "./tests/browser",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:6001",
    channel: process.env.CI ? undefined : "chrome",
  },
  workers: 1,
});
