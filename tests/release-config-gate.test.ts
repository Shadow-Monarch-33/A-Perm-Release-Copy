import { prepareOrigins } from "../scripts/release-origins.mjs";
import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { evaluateReleaseConfig } from "../scripts/check-release-config.mjs";

const tempDirs: string[] = [];

function createReleaseFixture({
  connectSrc = "'self' https://api.aperm.test wss://api.aperm.test https://proj.supabase.co wss://proj.supabase.co",
  wranglerToml = `name = "cubelab-multiplayer"
main = "src/index.ts"
compatibility_date = "2025-02-01"

[env.production.vars]
ENVIRONMENT = "production"
ALLOWED_ORIGINS = "https://aperm.test"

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
  writeFileSync(path.join(dir, "dist/assets/LearnView-test.js"), "// Current guide");
  writeFileSync(path.join(dir, "dist/assets/index-test.js"), "console.log('ok');");

  return dir;
}

const BASE_PROD_ENV = {
  VITE_LEGAL_EFFECTIVE_DATE: "2026-12-16",
  VITE_SUPABASE_URL: "https://proj.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key_123",
  VITE_SOCIAL_BATTLE_ENABLED: "true",
  VITE_SOCIAL_ROOM_PROOF: "true",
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
  it("passes with a complete config, matching allowlists and no guest-only downgrade", () => {
    const rootDir = createReleaseFixture();
    const check = (env: Record<string, string>) => evaluateReleaseConfig({ mode: "production", rootDir, env });
    expect(check(BASE_PROD_ENV).errors).toEqual([]);
    const legacy = "local." + Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url") + ".test";
    expect(check({ ...BASE_PROD_ENV, VITE_SUPABASE_PUBLISHABLE_KEY: "", VITE_SUPABASE_ANON_KEY: legacy }).errors).toEqual([]);
    const blank = check({ ...BASE_PROD_ENV, VITE_SUPABASE_URL: "", VITE_SUPABASE_PUBLISHABLE_KEY: "" });
    expect(blank.ok).toBe(false);
    expect(blank.errors.join("\n")).toContain("VITE_SUPABASE_URL");
    expect(blank.errors.join("\n")).toContain("VITE_SUPABASE_PUBLISHABLE_KEY");
  });

  it.each([
    ["VITE_LEGAL_EFFECTIVE_DATE", "2026-02-30"],
    ["VITE_SUPABASE_PUBLISHABLE_KEY", "sb_secret_test_key"],
    ["VITE_SUPABASE_PUBLISHABLE_KEY", "no-role"],
    ["VITE_SUPABASE_OAUTH_PREVIEW", "true"],
    ["VITE_SUPABASE_SERVICE_ROLE_KEY", "server-only"],
    ["VITE_SOCIAL_BATTLE_ENABLED", "false"],
    ["VITE_SOCIAL_ROOM_PROOF", "false"],
    ["VITE_MULTIPLAYER_URL", "https://api.aperm.test/"],
    ["PROD_ALLOWED_ORIGINS", "https://other.aperm.test"],
    ["PROD_ALLOWED_ORIGINS", "https://localhost"],
  ])("blocks an invalid %s without logging its value", (key, value) => {
    const result = evaluateReleaseConfig({
      rootDir: createReleaseFixture(), mode: "production", env: { ...BASE_PROD_ENV, [key]: value },
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain(key);
    if (value.length > 5) expect(result.errors.join("\n")).not.toContain(value);
  });

  it("updates both policies and the Worker origin together; rerunning is a no-op", () => {
    const rootDir = createReleaseFixture({ connectSrc: "'self'" });
    const env = { ...BASE_PROD_ENV, PROD_ALLOWED_ORIGINS: "https://another.aperm.test" };
    const check = () => evaluateReleaseConfig({ mode: "production", rootDir, env });
    expect(check().errors).toHaveLength(3);
    expect(() => prepareOrigins({ ...env, VITE_SUPABASE_URL: "https://*.test" }, rootDir)).toThrow();
    expect(prepareOrigins(env, rootDir)).toBe(3);
    expect(prepareOrigins(env, rootDir)).toBe(0);
    expect(check().errors).toEqual([]);
  });

  it("rejects legacy lesson chunks or browser source maps without rejecting shared practice data", () => {
    const rootDir = createReleaseFixture();
    const check = () => evaluateReleaseConfig({ mode: "production", rootDir, env: BASE_PROD_ENV });
    expect(check().ok).toBe(true);
    writeFileSync(path.join(rootDir, "dist/sw.js"), "assets/LearnView-test.js");
    writeFileSync(path.join(rootDir, "dist/assets/Algorithms-fixture.js"), "// Dev lesson fixture");
    writeFileSync(path.join(rootDir, "dist/assets/index-test.js.map"), "{}");
    expect(check().errors).toEqual(expect.arrayContaining([
      expect.stringContaining("LearnView must not be precached"),
      expect.stringContaining("Dev-only lesson asset"),
      expect.stringContaining("Unexpected public source map"),
    ]));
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
