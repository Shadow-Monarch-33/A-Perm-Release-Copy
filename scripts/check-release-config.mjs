#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const modeArg = process.argv.find((arg) => arg.startsWith("--mode="));
const mode = modeArg ? modeArg.slice("--mode=".length) : "ci";
if (mode !== "ci" && mode !== "production") {
  console.error(`Invalid --mode="${mode}". Expected "ci" or "production".`);
  process.exit(2);
}

const errors = [];
const info = [];

function isPlaceholder(value) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return true;
  if (/PENDING|PLACEHOLDER|TODO|EXAMPLE\.COM/i.test(trimmed)) return true;
  if (/^\[.*\]$/.test(trimmed)) return true;
  return false;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidHttpsOrigin(raw, { allowLocal = false } = {}) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || trimmed.includes("*")) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.search || parsed.hash) return null;
    if (parsed.pathname !== "/" && parsed.pathname !== "") return null;
    const isLocal =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "0.0.0.0";
    if (!allowLocal && isLocal) return null;
    return parsed;
  } catch {
    return null;
  }
}

// 1. vercel.json security headers & CSP
let vercelConnectSrc = "";
if (!existsSync("vercel.json")) {
  errors.push("vercel.json is missing.");
} else {
  try {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
    const headerRules = Array.isArray(vercel.headers) ? vercel.headers : [];
    const rootRule = headerRules.find((r) => r.source === "/(.*)") ?? headerRules[0];
    const headerMap = new Map(
      (rootRule?.headers ?? []).map((h) => [String(h.key).toLowerCase(), String(h.value)]),
    );

    if (headerMap.get("x-content-type-options") !== "nosniff") {
      errors.push("vercel.json must set X-Content-Type-Options: nosniff.");
    }
    if (!headerMap.get("referrer-policy")) {
      errors.push("vercel.json must set Referrer-Policy.");
    }
    if (headerMap.get("x-frame-options") !== "DENY") {
      errors.push("vercel.json must set X-Frame-Options: DENY.");
    }
    if (!headerMap.get("permissions-policy")) {
      errors.push("vercel.json must set Permissions-Policy.");
    }
    if (!headerMap.get("strict-transport-security")) {
      errors.push("vercel.json must set Strict-Transport-Security.");
    }

    const csp = headerMap.get("content-security-policy") ?? "";
    if (!csp) {
      errors.push("vercel.json is missing Content-Security-Policy.");
    } else if (csp.includes("*")) {
      errors.push("vercel.json Content-Security-Policy must not contain wildcard '*'.");
    } else {
      const directives = csp.split(";").map((s) => s.trim());
      vercelConnectSrc =
        directives.find((d) => d.toLowerCase().startsWith("connect-src ")) ?? "";
      info.push("vercel.json security headers & CSP validated.");
    }
  } catch (err) {
    errors.push(`vercel.json is invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// 2. public/_headers fallback check
if (!existsSync("public/_headers")) {
  errors.push("public/_headers is missing.");
} else {
  const headersRaw = readFileSync("public/_headers", "utf8");
  for (const required of [
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy:",
    "X-Frame-Options: DENY",
    "Permissions-Policy:",
    "Content-Security-Policy:",
  ]) {
    if (!headersRaw.includes(required)) {
      errors.push(`public/_headers missing "${required}".`);
    }
  }
  const cspLine = headersRaw
    .split("\n")
    .find((line) => line.includes("Content-Security-Policy:"));
  if (cspLine && cspLine.includes("*")) {
    errors.push("public/_headers Content-Security-Policy must not contain wildcard '*'.");
  }
}

// 3. worker/wrangler.toml wildcard check + [env.production.vars] parser
let wranglerProdAllowedOrigins = "";
if (!existsSync("worker/wrangler.toml")) {
  errors.push("worker/wrangler.toml is missing.");
} else {
  const toml = readFileSync("worker/wrangler.toml", "utf8");
  let currentSection = "";
  for (const rawLine of toml.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const secMatch = /^\[([^\]]+)\]$/.exec(line);
    if (secMatch) {
      currentSection = secMatch[1].trim();
      continue;
    }
    const kv = /^([A-Za-z0-9_]+)\s*=\s*"([^"]*)"/.exec(line);
    if (kv && kv[1] === "ALLOWED_ORIGINS") {
      if (kv[2].includes("*")) {
        errors.push(`worker/wrangler.toml [${currentSection || "root"}] ALLOWED_ORIGINS contains wildcard '*'.`);
      }
      if (currentSection === "env.production.vars") {
        wranglerProdAllowedOrigins = kv[2];
      }
    }
  }
}

// 4. Legal & GPL-3.0 notices + clean provenance
for (const file of [
  "public/THIRD_PARTY_NOTICES.txt",
  "public/algorithms/LICENSE-Logiqx.txt",
]) {
  if (!existsSync(file) || readFileSync(file, "utf8").trim().length === 0) {
    errors.push(`Required attribution/license file is missing or empty: ${file}`);
  }
}

for (const family of ["f2l", "cmll", "coll", "oll", "pll"]) {
  const file = `public/algorithms/${family}-v1.json`;
  if (!existsSync(file)) {
    errors.push(`Missing algorithm dataset: ${file}`);
  } else if (readFileSync(file, "utf8").includes("work/bulk/")) {
    errors.push(`${file} contains leaked local path "work/bulk/".`);
  }
}

// 5. dist/ checks (always run if dist exists; mandatory in --mode=production)
const distExists = existsSync("dist");
if (mode === "production" && !distExists) {
  errors.push("dist/ build directory is missing. Run `npm run build` before production release.");
}
if (distExists) {
  if (!existsSync("dist/sw.js")) errors.push("dist/sw.js is missing from production build.");
  if (!existsSync("dist/manifest.webmanifest")) {
    errors.push("dist/manifest.webmanifest is missing from production build.");
  }
  const assetsDir = "dist/assets";
  if (existsSync(assetsDir)) {
    const assetFiles = readdirSync(assetsDir).filter((f) => f.endsWith(".js"));
    for (const file of assetFiles) {
      if (file.includes("PrimitivesDemo")) {
        errors.push(`Dev-only PrimitivesDemo chunk shipped in dist/assets/${file}.`);
        break;
      }
      const content = readFileSync(path.join(assetsDir, file), "utf8");
      if (content.includes("Design Primitives") && content.includes("PrimitivesDemo")) {
        errors.push(`Dev-only PrimitivesDemo code shipped inside dist/assets/${file}.`);
        break;
      }
    }
    info.push(`Scanned ${assetFiles.length} built JS chunks: zero PrimitivesDemo bundles.`);
  }
}

// 6. Strict production launch blockers (--mode=production)
if (mode === "production") {
  const opName = process.env.VITE_LEGAL_OPERATOR_NAME ?? "";
  const privacyEmail = process.env.VITE_LEGAL_PRIVACY_EMAIL ?? "";
  const abuseEmail = process.env.VITE_LEGAL_ABUSE_EMAIL ?? "";

  if (isPlaceholder(opName)) {
    errors.push("Production blocker: VITE_LEGAL_OPERATOR_NAME is missing or still a placeholder.");
  }
  if (isPlaceholder(privacyEmail) || !SIMPLE_EMAIL_RE.test(privacyEmail.trim())) {
    errors.push("Production blocker: VITE_LEGAL_PRIVACY_EMAIL is missing, placeholder, or invalid email.");
  }
  if (isPlaceholder(abuseEmail) || !SIMPLE_EMAIL_RE.test(abuseEmail.trim())) {
    errors.push("Production blocker: VITE_LEGAL_ABUSE_EMAIL is missing, placeholder, or invalid email.");
  }

  const mpUrlRaw = process.env.VITE_MULTIPLAYER_URL ?? "";
  const mpParsed = isValidHttpsOrigin(mpUrlRaw, { allowLocal: false });
  if (!mpParsed) {
    errors.push(
      "Production blocker: VITE_MULTIPLAYER_URL must be a non-local https:// origin without paths, query strings, or wildcards.",
    );
  } else {
    const expectedHttps = mpParsed.origin;
    const expectedWss = `wss://${mpParsed.host}`;
    const tokens = vercelConnectSrc.split(/\s+/).slice(1);
    if (!tokens.includes("'self'") || !tokens.includes(expectedHttps) || !tokens.includes(expectedWss)) {
      errors.push(
        `Production blocker: vercel.json CSP connect-src must explicitly allow 'self', ${expectedHttps}, and ${expectedWss}.`,
      );
    }
  }

  const prodOriginsRaw =
    process.env.PROD_ALLOWED_ORIGINS ??
    process.env.ALLOWED_ORIGINS ??
    wranglerProdAllowedOrigins;
  const prodOrigins = prodOriginsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (prodOrigins.length === 0) {
    errors.push(
      "Production blocker: Worker production ALLOWED_ORIGINS is unconfigured (set PROD_ALLOWED_ORIGINS / ALLOWED_ORIGINS or [env.production.vars] in worker/wrangler.toml).",
    );
  } else {
    for (const entry of prodOrigins) {
      if (!isValidHttpsOrigin(entry, { allowLocal: false })) {
        errors.push(
          `Production blocker: invalid production ALLOWED_ORIGINS entry "${entry}" (must be an exact non-local https:// origin with no wildcards).`,
        );
      }
    }
  }
}

for (const line of info) {
  console.log(`[check-release:${mode}] OK: ${line}`);
}

if (errors.length > 0) {
  console.error(`\n[check-release:${mode}] FAILED (${errors.length} issue(s)):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`[check-release:${mode}] PASSED: all checks succeeded.`);
