import { defineConfig } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_ACCOUNTS_PORT ?? 6015);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/browser",
  testMatch: ["accounts-sync.spec.ts"],
  workers: 1,
  use: {
    baseURL,
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: `npm run preview -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
