import type { SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseConfig {
  url: string;
  key: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
  const key = (
    import.meta.env.VITE_SUPABASE_ANON_KEY ??
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    ""
  ).trim();
  if (!url || !key) return null;
  return { url, key };
}

export function isAccountSyncConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = "";

export async function getSupabaseClient(): Promise<SupabaseClient> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error("Account sync is not configured in this build.");
  }
  const key = `${cfg.url}::${cfg.key}`;
  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }

  const { createClient } = await import("@supabase/supabase-js");
  cachedClient = createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: "aperm-auth-session-v1",
    },
  });
  cachedConfigKey = key;
  return cachedClient;
}
