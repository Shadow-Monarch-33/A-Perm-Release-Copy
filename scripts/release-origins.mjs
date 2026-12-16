import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEnv } from "vite";
import { releaseOrigins } from "./production-origins.mjs";

export { releaseOrigins };

export function releaseEnv(rootDir = process.cwd()) {
  return loadEnv("production", rootDir, ["VITE_", "PROD_ALLOWED_ORIGINS"]);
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
