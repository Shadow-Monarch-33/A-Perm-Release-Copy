import type { SupabaseClient } from "@supabase/supabase-js";

export type OAuthProviderId = "google" | "github";

export interface SupabaseConfig {
  url: string;
  key: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
  const key =
    import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

export function isAccountSyncConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function getConfiguredOAuthProviders(): Record<OAuthProviderId, boolean> {
  return {
    google:
      (import.meta.env.VITE_SUPABASE_OAUTH_GOOGLE ?? "").trim().toLowerCase() ===
      "true",
    github:
      (import.meta.env.VITE_SUPABASE_OAUTH_GITHUB ?? "").trim().toLowerCase() ===
      "true",
  };
}

export function isOAuthDemoPreviewEnabled(): boolean {
  return (
    Boolean(import.meta.env.DEV) ||
    (import.meta.env.VITE_SUPABASE_OAUTH_PREVIEW ?? "").trim().toLowerCase() ===
      "true"
  );
}

let cached: { key: string; client: Promise<SupabaseClient> } | undefined;

export async function getSupabaseClient(): Promise<SupabaseClient> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error("Account sync is not configured in this build.");
  }
  const key = `${cfg.url}::${cfg.key}`;
  if (cached?.key === key) return cached.client;

  // Share the in-flight initialization as well as the initialized client.
  // Multiple consumers can open Social before the SDK import settles.
  const client = import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(cfg.url, cfg.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: "pkce",
        storageKey: "aperm-auth-session-v1",
      },
    }),
  );
  cached = { key, client };
  void client.catch(() => {
    if (cached?.client === client) cached = undefined;
  });
  return client;
}

export async function createEphemeralSupabaseClient(): Promise<SupabaseClient> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error("Account sync is not configured in this build.");
  }
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: "pkce",
      storageKey: "aperm-auth-recovery-ephemeral-v1",
    },
  });
}
