import { defineConfig } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 6011);
const mpPort = Number(process.env.MP_PORT ?? 6013);
process.env.MP_PORT = String(mpPort);
const baseURL = `http://127.0.0.1:${port}`;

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
      command: `node_modules/.bin/vite --host 127.0.0.1 --port ${port}`,
      url: baseURL,
      env: {
        ...process.env,
        // Browser fixtures intercept auth and inbox calls; never use a developer's hosted account.
        VITE_SUPABASE_URL: "http://127.0.0.1:1",
        VITE_SUPABASE_ANON_KEY: "local-fixture-only",
        VITE_SUPABASE_PUBLISHABLE_KEY: "",
        VITE_MULTIPLAYER_URL: `http://127.0.0.1:${mpPort}`,
      },
      reuseExistingServer: false,
      timeout: 60000,
    },
    {
      command: "npm run dev:multiplayer",
      url: `http://127.0.0.1:${mpPort}/api/health`,
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        MP_PORT: String(mpPort),
      },
      reuseExistingServer: false,
      timeout: 30000,
    },
  ],
});
