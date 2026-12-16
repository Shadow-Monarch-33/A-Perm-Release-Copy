import { defineConfig } from "@playwright/test";
const port = Number(process.env.PLAYWRIGHT_PROD_PORT ?? 4183);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: ["production.spec.ts", "aperm2-pwa.spec.ts"],
  workers: 1,
  use: { baseURL, channel: process.env.CI ? undefined : "chrome" },
  webServer: {
    command: `node_modules/.bin/vite preview --host 127.0.0.1 --strictPort --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
