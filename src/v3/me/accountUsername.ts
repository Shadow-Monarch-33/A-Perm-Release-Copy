import { useEffect, useRef, useState } from "react";
import { getSupabaseClient } from "../../accounts/supabaseClient";

export type AccountIdentity = {
  username: string | null;
  displayName: string | null;
  nextUsernameChangeAt: string | null;
};

export async function readAccountIdentity(): Promise<AccountIdentity> {
  const { data, error } = await (await getSupabaseClient()).rpc("account_identity");
  if (error) throw error;
  return data as AccountIdentity;
}

export async function saveAccountUsername(username: string): Promise<AccountIdentity> {
  const { data, error } = await (await getSupabaseClient()).rpc("account_set_username", { p_username: username });
  if (error) throw error;
  return data as AccountIdentity;
}

export function usernameError(error: unknown): string {
  const reason = error && typeof error === "object" && "message" in error ? error.message : null;
  if (reason === "username_taken") return "That username is unavailable. Try another.";
  if (reason === "username_invalid") return "Use 3–24 letters, numbers or underscores.";
  if (reason === "username_change_too_soon") return "You can only change your username once every seven days. Capitalization changes are still allowed.";
  return "Couldn’t save your username. Try again.";
}

export function useAccountIdentity(accountId: string | null) {
  const current = useRef(accountId);
  current.current = accountId;
  const [loaded, setLoaded] = useState<{ accountId: string; data: AccountIdentity | null } | null>(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!accountId) return;
    let active = true;
    void readAccountIdentity().then(
      (data) => { if (active) setLoaded({ accountId, data }); },
      () => { if (active) setLoaded({ accountId, data: null }); },
    );
    return () => { active = false; };
  }, [accountId, attempt]);
  return {
    identity: loaded?.accountId === accountId ? loaded.data : undefined,
    updateIdentity: (data: AccountIdentity) => {
      if (accountId && current.current === accountId) setLoaded({ accountId, data });
    },
    retry: () => retry((value) => value + 1),
  };
}
