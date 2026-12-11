import { useCallback, useEffect, useState } from "react";
import { getSupabaseClient } from "../../accounts/supabaseClient";

type SocialSession = "checking" | "ready" | "sign-in" | "unavailable";

/** A saved local profile isn't authorization to fetch private Social data. */
export function useSocialSession(viewer: string) {
  const [resolved, setResolved] = useState<{ viewer: string; state: SocialSession }>();
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => { setResolved(undefined); setAttempt(n => n + 1); }, []);

  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    void getSupabaseClient().then(client => {
      if (!active) return;
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (active) setResolved({ viewer, state: session?.user.id === viewer ? "ready" : "sign-in" });
      });
      stop = () => data.subscription.unsubscribe();
    }).catch(() => {
      if (active) setResolved({ viewer, state: "unavailable" });
    });
    return () => { active = false; stop?.(); };
  }, [viewer, attempt]);

  return { state: resolved?.viewer === viewer ? resolved.state : ("checking" as const), retry };
}
