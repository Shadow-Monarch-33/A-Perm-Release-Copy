#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { releaseEnv, releaseOrigins } from "./release-origins.mjs";
import { pathToFileURL } from "node:url";

function isPlaceholder(value) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return true;
  if (/PENDING|PLACEHOLDER|TODO|EXAMPLE\.COM/i.test(trimmed)) return true;
  if (/^\[.*\]$/.test(trimmed)) return true;
  return false;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isPublicKey(value) {
  if (isPlaceholder(value)) return false;
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(value)) return true;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString()).role === "anon";
  } catch {
    return false;
  }
}

export function evaluateReleaseConfig({
  mode = "ci",
  prebuild = false,
  env = process.env,
  rootDir = process.cwd(),
} = {}) {
  const errors = [];
  const info = [];
  const p = (rel) => path.join(rootDir, rel);

  // 1. vercel.json security headers & CSP
  let vercelConnectSrc = "";
  if (!existsSync(p("vercel.json"))) {
    errors.push("vercel.json is missing.");
  } else {
    try {
      const vercel = JSON.parse(readFileSync(p("vercel.json"), "utf8"));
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
  let fallbackConnectSrc = "";
  if (!existsSync(p("public/_headers"))) {
    errors.push("public/_headers is missing.");
  } else {
    const headersRaw = readFileSync(p("public/_headers"), "utf8");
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
    fallbackConnectSrc = cspLine?.split(";").map(s => s.trim()).find(s => s.startsWith("connect-src ")) ?? "";
    if (cspLine && cspLine.includes("*")) {
      errors.push("public/_headers Content-Security-Policy must not contain wildcard '*'.");
    }
  }

  // 3. worker/wrangler.toml wildcard check + [env.production.vars] & DO bindings parser
  let wranglerProdAllowedOrigins = "";
  let workerMode = "";
  const wranglerProdDoBindings = new Map();
  if (!existsSync(p("worker/wrangler.toml"))) {
    errors.push("worker/wrangler.toml is missing.");
  } else {
    const toml = readFileSync(p("worker/wrangler.toml"), "utf8");
    let currentSection = "";
    let binding = {};
    for (const rawLine of toml.split("\n")) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const secMatch = /^\[\[?([^\]]+)\]?\]$/.exec(line);
      if (secMatch) {
        currentSection = secMatch[1].trim();
        binding = {};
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
      if (kv && kv[1] === "ENVIRONMENT" && currentSection === "env.production.vars") {
        workerMode = kv[2];
      }
      if (kv && currentSection === "env.production.durable_objects.bindings") {
        binding[kv[1]] = kv[2];
        if (binding.name && binding.class_name) wranglerProdDoBindings.set(binding.name, binding.class_name);
      }
    }
  }

  // 4. Legal & GPL-3.0 notices + clean provenance
  for (const file of [
    "public/THIRD_PARTY_NOTICES.txt",
    "public/algorithms/LICENSE-Logiqx.txt",
  ]) {
    if (!existsSync(p(file)) || readFileSync(p(file), "utf8").trim().length === 0) {
      errors.push(`Required attribution/license file is missing or empty: ${file}`);
    }
  }

  for (const family of ["f2l", "cmll", "coll", "oll", "pll"]) {
    const file = `public/algorithms/${family}-v1.json`;
    if (!existsSync(p(file))) {
      errors.push(`Missing algorithm dataset: ${file}`);
    } else if (readFileSync(p(file), "utf8").includes("work/bulk/")) {
      errors.push(`${file} contains leaked local path "work/bulk/".`);
    }
  }

  // 5. dist/ checks (always run if dist exists; mandatory in --mode=production)
  const distExists = existsSync(p("dist"));
  if (mode === "production" && !prebuild && !distExists) {
    errors.push("dist/ build directory is missing. Run `npm run build` before production release.");
  }
  if (distExists && !prebuild) {
    if (!existsSync(p("dist/sw.js"))) errors.push("dist/sw.js is missing from production build.");
    if (!existsSync(p("dist/manifest.webmanifest"))) {
      errors.push("dist/manifest.webmanifest is missing from production build.");
    }
    const assetsDir = p("dist/assets");
    if (existsSync(assetsDir)) {
      const names = readdirSync(assetsDir);
      for (const file of names) {
        if (file.endsWith(".map")) errors.push("Unexpected public source map in dist/assets/" + file + ".");
        if (/^(?:Algorithms|ImportedCollection)-/.test(file)) {
          errors.push("Dev-only lesson asset shipped in dist/assets/" + file + ".");
        }
      }
      const lesson = names.find(name => /^LearnView-.*\.js$/.test(name));
      if (!lesson) errors.push("Missing lazy LearnView chunk in dist/assets.");
      else if (existsSync(p("dist/sw.js")) && readFileSync(p("dist/sw.js"), "utf8").includes(lesson)) {
        errors.push("LearnView must not be precached on Solve.");
      }
      const assetFiles = names.filter((f) => f.endsWith(".js"));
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
      info.push(`Scanned ${assetFiles.length} built JS chunks for dev-only entries and source maps.`);
    }
  }

  // 6. Strict production launch blockers (--mode=production)
  if (mode === "production") {
    const opName = env.VITE_LEGAL_OPERATOR_NAME ?? "";
    const privacyEmail = env.VITE_LEGAL_PRIVACY_EMAIL ?? "";
    const abuseEmail = env.VITE_LEGAL_ABUSE_EMAIL ?? "";

    if (isPlaceholder(opName)) {
      errors.push("Production blocker: VITE_LEGAL_OPERATOR_NAME is missing or still a placeholder.");
    }
    if (isPlaceholder(privacyEmail) || !SIMPLE_EMAIL_RE.test(privacyEmail.trim())) {
      errors.push("Production blocker: VITE_LEGAL_PRIVACY_EMAIL is missing, placeholder, or invalid email.");
    }
    if (isPlaceholder(abuseEmail) || !SIMPLE_EMAIL_RE.test(abuseEmail.trim())) {
      errors.push("Production blocker: VITE_LEGAL_ABUSE_EMAIL is missing, placeholder, or invalid email.");
    }

    const date = env.VITE_LEGAL_EFFECTIVE_DATE ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date) {
      errors.push("Production blocker: VITE_LEGAL_EFFECTIVE_DATE must be a valid YYYY-MM-DD date.");
    }

    const origins = releaseOrigins(env, errors);
    if (origins) {
      for (const [name, value] of [["vercel.json", vercelConnectSrc], ["public/_headers", fallbackConnectSrc]]) {
        if (value !== origins.connectSrc) {
          errors.push(`Production blocker: ${name} CSP connect-src does not match Race and Supabase HTTPS/WSS. Run npm run prepare:origins.`);
        }
      }
      if (wranglerProdAllowedOrigins !== origins.app) {
        errors.push("Production blocker: Worker ALLOWED_ORIGINS differs from PROD_ALLOWED_ORIGINS. Run npm run prepare:origins.");
      }
    }
    if (workerMode !== "production") errors.push("Production blocker: Worker ENVIRONMENT must be production.");

    // The public beta includes accounts, Social and authenticated Race invitations.
    const keys = [env.VITE_SUPABASE_ANON_KEY, env.VITE_SUPABASE_PUBLISHABLE_KEY]
      .map(k => k?.trim()).filter(Boolean);
    if (keys.length !== 1 || !isPublicKey(keys[0])) {
      errors.push("Production blocker: provide exactly one public VITE_SUPABASE_PUBLISHABLE_KEY or legacy VITE_SUPABASE_ANON_KEY.");
    }
    for (const flag of ["VITE_SOCIAL_BATTLE_ENABLED", "VITE_SOCIAL_ROOM_PROOF"]) {
      if (env[flag] !== "true") errors.push(`Production blocker: ${flag} must be true.`);
    }
    if (env.VITE_SUPABASE_OAUTH_PREVIEW?.trim().toLowerCase() === "true") {
      errors.push("Production blocker: disable VITE_SUPABASE_OAUTH_PREVIEW.");
    }
    for (const name of Object.keys(env)) {
      if (name.startsWith("VITE_") && env[name] && /SECRET|SERVICE_ROLE|TOKEN|PROOF_KEY|PASSWORD|PRIVATE_KEY/i.test(name)) {
        errors.push(`Production blocker: ${name} must not be included in the public build.`);
      }
    }
    for (const [binding, className] of [["ROOMS", "RoomDurableObject"], ["COMMUNITY", "CommunityDurableObject"]]) {
      if (wranglerProdDoBindings.get(binding) !== className) {
        errors.push(`Production blocker: configure [[env.production.durable_objects.bindings]] for "${binding}" with class "${className}".`);
      }
    }
  }

  return { ok: errors.length === 0, errors, info };
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const modeArg = process.argv.find((arg) => arg.startsWith("--mode="));
  const mode = modeArg ? modeArg.slice("--mode=".length) : "ci";
  if (mode !== "ci" && mode !== "production") {
    console.error(`Invalid --mode="${mode}". Expected "ci" or "production".`);
    process.exit(2);
  }

  const { ok, errors, info } = evaluateReleaseConfig({
    mode,
    env: mode === "production" ? releaseEnv() : process.env,
    prebuild: process.argv.includes("--prebuild"),
  });

  for (const line of info) {
    console.log(`[check-release:${mode}] OK: ${line}`);
  }

  if (!ok) {
    console.error(`\n[check-release:${mode}] FAILED (${errors.length} issue(s)):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(`[check-release:${mode}] PASSED: all checks succeeded.`);
}
