import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { evaluateReleaseConfig } from "../scripts/check-release-config.mjs";

const tempDirs: string[] = [];

function createReleaseFixture({
  connectSrc = "'self' https://api.aperm.test wss://api.aperm.test",
  wranglerToml = `name = "cubelab-multiplayer"
main = "src/index.ts"
compatibility_date = "2025-02-01"

[[env.production.durable_objects.bindings]]
name = "ROOMS"
class_name = "RoomDurableObject"

[[env.production.durable_objects.bindings]]
name = "COMMUNITY"
class_name = "CommunityDurableObject"
`,
}: {
  connectSrc?: string;
  wranglerToml?: string;
} = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "aperm-release-gate-"));
  tempDirs.push(dir);

  writeFileSync(
    path.join(dir, "vercel.json"),
    JSON.stringify({
      headers: [
        {
          source: "/(.*)",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Permissions-Policy", value: "camera=()" },
            { key: "Strict-Transport-Security", value: "max-age=63072000" },
            { key: "Content-Security-Policy", value: `default-src 'self'; connect-src ${connectSrc}` },
          ],
        },
      ],
    }),
  );

  mkdirSync(path.join(dir, "public/algorithms"), { recursive: true });
  writeFileSync(
    path.join(dir, "public/_headers"),
    [
      "/*\n",
      "  X-Content-Type-Options: nosniff\n",
      "  Referrer-Policy: strict-origin-when-cross-origin\n",
      "  X-Frame-Options: DENY\n",
      "  Permissions-Policy: camera=()\n",
      `  Content-Security-Policy: default-src 'self'; connect-src ${connectSrc}\n`,
    ].join(""),
  );
  writeFileSync(path.join(dir, "public/THIRD_PARTY_NOTICES.txt"), "MIT / GPL-3.0\n");
  writeFileSync(path.join(dir, "public/algorithms/LICENSE-Logiqx.txt"), "GPL-3.0\n");
  for (const family of ["f2l", "cmll", "coll", "oll", "pll"]) {
    writeFileSync(path.join(dir, `public/algorithms/${family}-v1.json`), "{}");
  }

  mkdirSync(path.join(dir, "worker"), { recursive: true });
  writeFileSync(path.join(dir, "worker/wrangler.toml"), wranglerToml);

  mkdirSync(path.join(dir, "dist/assets"), { recursive: true });
  writeFileSync(path.join(dir, "dist/sw.js"), "// sw");
  writeFileSync(path.join(dir, "dist/manifest.webmanifest"), "{}");
  writeFileSync(path.join(dir, "dist/assets/index-test.js"), "console.log('ok');");

  return dir;
}

const BASE_PROD_ENV = {
  VITE_LEGAL_OPERATOR_NAME: "A Perm Test Operator",
  VITE_LEGAL_PRIVACY_EMAIL: "privacy@aperm.test",
  VITE_LEGAL_ABUSE_EMAIL: "abuse@aperm.test",
  VITE_MULTIPLAYER_URL: "https://api.aperm.test",
  PROD_ALLOWED_ORIGINS: "https://aperm.test",
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("check-release-config --mode=production", () => {
  it("allows guest-only production build when Supabase and OAuth are unconfigured", () => {
    const rootDir = createReleaseFixture();
    const res = evaluateReleaseConfig({
      mode: "production",
      env: { ...BASE_PROD_ENV },
      rootDir,
    });
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("accepts VITE_SUPABASE_PUBLISHABLE_KEY without VITE_SUPABASE_ANON_KEY", () => {
    const rootDir = createReleaseFixture({
      connectSrc: "'self' https://api.aperm.test wss://api.aperm.test https://proj.supabase.co",
    });
    const res = evaluateReleaseConfig({
      mode: "production",
      env: {
        ...BASE_PROD_ENV,
        VITE_SUPABASE_URL: "https://proj.supabase.co",
        VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key_123",
      },
      rootDir,
    });
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it("requires hosted Supabase config when OAuth flags are enabled", () => {
    const rootDir = createReleaseFixture();
    const res = evaluateReleaseConfig({
      mode: "production",
      env: {
        ...BASE_PROD_ENV,
        VITE_SUPABASE_OAUTH_GOOGLE: "true",
      },
      rootDir,
    });
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes("VITE_SUPABASE_URL"))).toBe(true);
    expect(res.errors.some((e) => e.includes("VITE_SUPABASE_PUBLISHABLE_KEY"))).toBe(true);
  });

  it("enforces named [env.production] DO bindings even when PROD_ALLOWED_ORIGINS is external", () => {
    const rootDir = createReleaseFixture({
      wranglerToml: `name = "cubelab-multiplayer"
main = "src/index.ts"
compatibility_date = "2025-02-01"

[[durable_objects.bindings]]
name = "ROOMS"
class_name = "RoomDurableObject"

[[durable_objects.bindings]]
name = "COMMUNITY"
class_name = "CommunityDurableObject"
`,
    });
    const res = evaluateReleaseConfig({
      mode: "production",
      env: { ...BASE_PROD_ENV },
      rootDir,
    });
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('durable_objects.bindings]] for "ROOMS"'))).toBe(true);
    expect(res.errors.some((e) => e.includes('durable_objects.bindings]] for "COMMUNITY"'))).toBe(
      true,
    );
  });
});
