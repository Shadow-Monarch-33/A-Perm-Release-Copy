import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEnv } from "vite";

export function releaseEnv(rootDir = process.cwd()) {
  return loadEnv("production", rootDir, ["VITE_", "PROD_ALLOWED_ORIGINS"]);
}

// Require canonical DNS origins. No paths, fragments, IPs, credentials or globs:
// both the Worker and the Social function compare the Origin header literally.
function origin(raw, name, errors) {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" && u.origin === raw &&
        /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(u.hostname) &&
        !/(^|\.)(localhost|local|invalid|example|example\.(com|net|org))$/.test(u.hostname)) {
      return u;
    }
  } catch { /* Report the setting name, never the raw value. */ }
  errors.push(`Production blocker: ${name} must be a single exact HTTPS origin without a trailing slash.`);
  return null;
}

export function releaseOrigins(env, errors) {
  const worker = origin(env.VITE_MULTIPLAYER_URL, "VITE_MULTIPLAYER_URL", errors);
  const supabase = origin(env.VITE_SUPABASE_URL, "VITE_SUPABASE_URL", errors);
  const app = origin(env.PROD_ALLOWED_ORIGINS, "PROD_ALLOWED_ORIGINS", errors);
  if (!worker || !supabase || !app) return null;
  if (new Set([app.origin, worker.origin, supabase.origin]).size !== 3) {
    errors.push("Production blocker: the app, Worker, and Supabase must have distinct origins.");
    return null;
  }
  return {
    app: app.origin,
    connectSrc: `connect-src 'self' ${worker.origin} wss://${worker.host} ${supabase.origin} wss://${supabase.host}`,
  };
}

export function prepareOrigins(env, rootDir = process.cwd()) {
  const errors = [];
  const origins = releaseOrigins(env, errors);
  if (!origins) throw new Error(errors.join("\n"));

  // Prepare the three edits in memory first; fail on unexpected config shapes.
  const changes = [];
  for (const name of ["vercel.json", "public/_headers", "worker/wrangler.toml"]) {
    const file = join(rootDir, name);
    const before = readFileSync(file, "utf8");
    const isWorker = name.endsWith(".toml");
    const pattern = isWorker
      ? /(^\[env\.production\.vars\]\s*\n(?:[^\[\n]*\n)*?ALLOWED_ORIGINS\s*=\s*)"[^"]*"/gm
      : /connect-src [^;"\n]*/g;
    if (before.match(pattern)?.length !== 1) throw new Error(`Expected one release target in ${name}.`);
    const after = before.replace(pattern, isWorker ? `$1"${origins.app}"` : origins.connectSrc);
    if (name === "vercel.json") JSON.parse(after);
    if (after !== before) changes.push({ file, after });
  }
  for (const { file, after } of changes) writeFileSync(file, after);
  return changes.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const count = prepareOrigins(releaseEnv());
    console.log(`Updated ${count} origin configuration file(s). Review the diff before deploying.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
