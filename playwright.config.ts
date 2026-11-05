import { defineConfig } from "@playwright/test";
export default defineConfig({
  testIgnore: "production.spec.ts",
  testDir: "./tests/browser",
  use: { baseURL: "http://localhost:5173", channel: "chrome" },
  workers: 1,
});
