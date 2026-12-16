// Keep the build gate, origin stamping, and post-deploy checks on one policy.
// All three must name exact public HTTPS DNS origins, not paths, IPs or globs.
function origin(raw, name, errors) {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" && u.origin === raw && !u.port &&
        /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(u.hostname) &&
        !/(^|\.)(localhost|local|invalid|example|example\.(com|net|org))$/.test(u.hostname)) {
      return u;
    }
  } catch { /* Report the setting name, never the raw value. */ }
  errors.push(`Production blocker: ${name} must be a single exact HTTPS origin without a port or trailing slash.`);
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
