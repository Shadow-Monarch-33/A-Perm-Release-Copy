import { defineConfig } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 6011);
const mpPort = Number(process.env.MP_PORT ?? 6013);
process.env.MP_PORT = String(mpPort);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/browser",
  testIgnore: [
    "production.spec.ts",
    "aperm2-pwa.spec.ts",
    "aperm2-primitives.spec.ts",
  ],
  workers: 1,
  use: {
    baseURL,
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: [
    {
      command: `npm run dev -- --port ${port}`,
      url: baseURL,
      env: {
        ...process.env,
        VITE_MULTIPLAYER_URL: `http://127.0.0.1:${mpPort}`,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
    {
      command: "npm run dev:multiplayer",
      url: `http://127.0.0.1:${mpPort}/api/health`,
      env: {
        ...process.env,
        MP_PORT: String(mpPort),
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30000,
    },
  ],
});
