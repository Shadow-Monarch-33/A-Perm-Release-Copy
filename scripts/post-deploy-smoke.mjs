#!/usr/bin/env node
import * as tls from "node:tls";
import { pathToFileURL } from "node:url";
import { releaseOrigins } from "./production-origins.mjs";
import { inspectPeerCaChain } from "./managed-ca-chain.mjs";

const timeoutMs = 10_000;
const minCertificateDays = 7;
const dayMs = 86_400_000;
const redirects = new Set([301, 302, 307, 308]);

function requireCheck(condition, message) {
  if (!condition) throw new Error(message);
}

export function smokeConfig(env) {
  const frontend = env.FRONTEND_URL?.trim();
  const api = env.API_URL?.trim();
  const supabase = env.SUPABASE_URL?.trim();
  const errors = [];
  const origins = releaseOrigins({
    PROD_ALLOWED_ORIGINS: frontend,
    VITE_MULTIPLAYER_URL: api,
    VITE_SUPABASE_URL: supabase,
  }, errors);
  requireCheck(origins,
    "Set FRONTEND_URL, API_URL and SUPABASE_URL to the three distinct, approved HTTPS origins (no paths, trailing slash, or custom ports).");
  requireCheck(env.NODE_TLS_REJECT_UNAUTHORIZED !== "0", "TLS certificate validation must be enabled.");
  return { frontend, api, connectSources: origins.connectSrc.split(" ").slice(1) };
}

function trustedCertificateDetails(origin) {
  const hostname = new URL(origin).hostname;
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: hostname, port: 443, servername: hostname, rejectUnauthorized: true, minVersion: "TLSv1.2" });
    const timer = setTimeout(() => socket.destroy(new Error("TLS connection timed out")), timeoutMs);
    socket.once("secureConnect", () => {
      clearTimeout(timer);
      try {
        const peer = socket.getPeerCertificate(true);
        const expiry = Date.parse(peer.valid_to);
        let caChain = { status: "inconclusive" };
        try {
          caChain = inspectPeerCaChain(peer, tls.getCACertificates?.("default") ?? []);
        } catch { /* Node could confirm TLS without exposing issuer details. */ }
        resolve({ expiry, caChain });
      } catch (error) {
        reject(error);
      } finally {
        socket.destroy();
      }
    });
    socket.once("error", (error) => { clearTimeout(timer); reject(error); });
  });
}

function expectType(response, type, label) {
  const given = response.headers.get("content-type")?.split(";", 1)[0].toLowerCase();
  requireCheck((typeof type === "string" ? given === type : type.test(given ?? "")), `${label}: wrong Content-Type.`);
}

function checkFrontendHeaders(headers, connectSources) {
  requireCheck(headers.get("x-content-type-options") === "nosniff", "Frontend headers: missing nosniff.");
  requireCheck(headers.get("x-frame-options") === "DENY", "Frontend headers: missing frame denial.");
  requireCheck(headers.get("referrer-policy") === "strict-origin-when-cross-origin", "Frontend headers: unexpected Referrer-Policy.");
  const permissions = headers.get("permissions-policy") ?? "";
  requireCheck(["camera=()", "microphone=()", "geolocation=()"].every(policy => permissions.split(/ *, */).includes(policy)),
    "Frontend headers: camera, microphone and geolocation must be disabled.");
  const hsts = /(?:^|;)\s*max-age\s*=\s*(\d+)(?=\s*(?:;|$))/i.exec(headers.get("strict-transport-security") ?? "");
  requireCheck(hsts && Number(hsts[1]) >= 31_536_000, "Frontend headers: HSTS needs a lifetime of at least one year.");

  const csp = headers.get("content-security-policy") ?? "";
  const directives = csp.split(";").map(s => s.trim().split(/\s+/)).filter(([name]) => name);
  const byName = new Map(directives.map(([name, ...sources]) => [name.toLowerCase(), sources]));
  requireCheck(directives.length > 0 && byName.size === directives.length && !csp.includes("*"),
    "Frontend headers: missing, duplicated, or wildcard CSP directive.");
  const matches = (directive, expected) => {
    const sources = byName.get(directive) ?? [];
    return sources.length === expected.length && expected.every(source => sources.includes(source));
  };
  requireCheck(matches("connect-src", connectSources), "Frontend headers: connect-src differs from approved Worker and Supabase HTTPS/WSS origins.");
  requireCheck(matches("default-src", ["'self'"]) && matches("object-src", ["'none'"]) &&
    matches("frame-ancestors", ["'none'"]) && matches("base-uri", ["'self'"]),
  "Frontend headers: missing CSP document restrictions.");
}

/** Only fixed, read-only checks. Dependencies are injectable for network-free testing. */
export async function runSmoke(config, {
  fetchImpl = fetch, certificateDetails = trustedCertificateDetails, now = Date.now, log = console.log, healthOnly = false,
} = {}) {
  async function get(label, url, { status = 200, headers = {} } = {}) {
    let response;
    try {
      response = await fetchImpl(url, {
        method: "GET", redirect: "manual", signal: AbortSignal.timeout(timeoutMs),
        headers: { "Cache-Control": "no-cache", ...headers },
      });
    } catch {
      throw new Error(`${label}: connection failed or timed out.`);
    }
    requireCheck(response.status === status, `${label}: expected HTTP ${status}, got ${response.status}.`);
    return response;
  }
  async function checkTls(label, origin, path) {
    let certificate;
    try {
      certificate = await certificateDetails(origin);
    } catch {
      throw new Error(`${label}: could not establish a trusted TLS connection.`);
    }
    const days = Math.floor((certificate.expiry - now()) / dayMs);
    requireCheck(days >= minCertificateDays, `${label}: certificate expires in less than ${minCertificateDays} days or its expiry is unavailable.`);
    if (certificate.caChain?.status === "p256") {
      throw new Error(`${label}: ECDSA P-256 CA key in the observed TLS chain (SHA-256 ${certificate.caChain.fingerprint}). Ask the hosting provider to verify or replace the public CA chain before March 15, 2027.`);
    }
    requireCheck(certificate.caChain?.status === "clear",
      `${label}: CA-chain check inconclusive; Node did not establish a complete inspectable issuer path. Verify the public chain with the hosting provider before sign-off.`);

    const httpsUrl = origin + path;
    let response;
    try {
      response = await fetchImpl(httpsUrl.replace(/^https:/, "http:"), {
        method: "GET", redirect: "manual", signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new Error(`${label}: HTTP redirect check could not connect.`);
    }
    let location;
    try { location = new URL(response.headers.get("location")).href; }
    catch { /* Require an absolute HTTPS redirect below. */ }
    await response.body?.cancel();
    requireCheck(redirects.has(response.status) && location === httpsUrl,
      `${label}: HTTP must redirect to the same host and path on HTTPS.`);
    log(`[smoke] ${label}: trusted TLS, ${days} certificate days left, no P-256 CA in the inspected Node chain, HTTPS redirect OK`);
  }

  if (!healthOnly) {
    await checkTls("Frontend", config.frontend, "/");
    await checkTls("Worker", config.api, "/api/health");
  }

  const root = await get("Frontend root", config.frontend + "/");
  expectType(root, "text/html", "Frontend root");
  const html = await root.text();
  requireCheck(/\bid=["']root["']/.test(html) && /<title>\s*A Perm\b/i.test(html), "Frontend root: A Perm app mount or title is missing.");
  if (!healthOnly) checkFrontendHeaders(root.headers, config.connectSources);
  log(`[smoke] Frontend: HTTP 200 and A Perm HTML${healthOnly ? "" : "; expected security headers and browser origins"}`);

  const health = await get("Worker health", config.api + "/api/health", { headers: { Origin: config.frontend } });
  expectType(health, "application/json", "Worker health");
  let payload;
  try { payload = await health.json(); }
  catch { throw new Error("Worker health: invalid JSON."); }
  requireCheck(payload?.ok === true && payload.service === "aperm-multiplayer" &&
    typeof payload.version === "string" && /^[\w.-]{1,64}$/.test(payload.version),
  "Worker health: unexpected service, status, or version.");
  requireCheck(health.headers.get("access-control-allow-origin") === config.frontend &&
    (health.headers.get("vary") ?? "").toLowerCase().split(/\s*,\s*/).includes("origin"),
  "Worker health: approved browser origin not reflected safely.");
  log(`[smoke] Worker: healthy (${payload.version}); app origin allowed`);

  if (!healthOnly) {
    const manifest = await get("Manifest", config.frontend + "/manifest.webmanifest");
    expectType(manifest, /^application\/(?:manifest\+json|json)$/, "Manifest");
    let pwa;
    try { pwa = await manifest.json(); }
    catch { throw new Error("Manifest: invalid JSON."); }
    requireCheck(pwa?.name === "A Perm" && pwa.display === "standalone" &&
      Array.isArray(pwa.icons) && ["192x192", "512x512"].every(size => pwa.icons.some(icon => icon?.sizes === size)),
    "Manifest: missing A Perm standalone settings or install icons.");
    const sw = await get("Service worker", config.frontend + "/sw.js");
    expectType(sw, /^(?:application|text)\/javascript$/, "Service worker");
    await sw.body?.cancel();
    const notices = await get("Third-party notices", config.frontend + "/THIRD_PARTY_NOTICES.txt");
    requireCheck((await notices.text()).includes("A Perm"), "Third-party notices: wrong document.");
    const data = await get("F2L dataset", config.frontend + "/algorithms/f2l-v1.json");
    expectType(data, "application/json", "F2L dataset");
    requireCheck(!(await data.text()).includes("work/bulk/"), "F2L dataset: contains a local workspace path.");
    const license = await get("GPL license", config.frontend + "/algorithms/LICENSE-Logiqx.txt");
    requireCheck(/gnu general public license/i.test(await license.text()), "GPL license: wrong document.");
    log("[smoke] PWA, training dataset and license artifacts served");

    const missing = await get("Missing document", config.frontend + "/aperm-missing-page-check", { status: 404 });
    expectType(missing, "text/html", "Missing document");
    requireCheck((await missing.text()).includes("Page not found"), "Missing document: branded fallback is absent.");
    log("[smoke] Unknown path: branded HTTP 404");
  }

  log(healthOnly ? "[smoke] PASS: frontend and Worker health." :
    "[smoke] PASS: read-only hosted checks. Sign off browser, email, Social and Battle flows separately.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    requireCheck(process.argv.slice(2).every(flag => flag === "--health-only" || flag === "--strict-headers"),
      "Usage: set FRONTEND_URL, API_URL and SUPABASE_URL, then run npm run smoke:deploy [-- --health-only].");
    await runSmoke(smokeConfig(process.env), { healthOnly: process.argv.includes("--health-only") });
  } catch (error) {
    console.error("[smoke] FAIL:", error instanceof Error ? error.message : "Unexpected check failure.");
    process.exitCode = 1;
  }
}
