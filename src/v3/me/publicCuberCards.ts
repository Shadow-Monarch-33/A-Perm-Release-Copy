import { useEffect, useRef, useState } from "react";
import { getSupabaseClient, isAccountSyncConfigured } from "../../accounts/supabaseClient";

export type CuberActivity = "online" | "idle" | "offline";
export const ACTIVITY_LABEL = { online: "Online", idle: "Idle", offline: "Offline" } as const;
const IDLE_MS = 5 * 60 * 1000;
const CARD_CHANGED = "aperm:public-card-changed";

export interface OwnedCuberCard {
  share_id: string;
  display_name: string;
  status_note: string;
  note_expires_at: string | null;
}

export interface PublicCuberCard {
  display_name: string;
  status_note: string;
  activity: CuberActivity;
}

export async function readOwnedCuberCard(accountId: string): Promise<OwnedCuberCard | null> {
  const client = await getSupabaseClient();
  const { data, error } = await client.from("public_cuber_cards")
    .select("share_id, display_name, status_note, note_expires_at")
    .eq("owner_id", accountId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function readPublicCuberCard(shareId: string): Promise<PublicCuberCard | null> {
  const client = await getSupabaseClient();
  const { data, error } = await client.rpc("read_cuber_card", { p_share_id: shareId }).maybeSingle();
  if (error) throw error;
  return data as PublicCuberCard | null;
}

export function notifyCuberCardChanged() {
  window.dispatchEvent(new Event(CARD_CHANGED));
}

export function useCuberActivity(accountId: string | undefined): CuberActivity {
  const lastInput = useRef(Date.now());
  const [activity, setActivity] = useState<CuberActivity>(() => navigator.onLine ? "online" : "offline");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function refresh() {
      clearTimeout(timer);
      timer = undefined;
      const idleIn = IDLE_MS - (Date.now() - lastInput.current);
      const state = !navigator.onLine ? "offline" : document.hidden || idleIn <= 0 ? "idle" : "online";
      setActivity(state);
      if (state === "online") timer = setTimeout(refresh, idleIn);
    }
    function input() {
      if (document.hidden) return;
      lastInput.current = Date.now();
      if (!timer) refresh();
    }
    function visibility() {
      if (!document.hidden) lastInput.current = Date.now();
      refresh();
    }
    const events = ["pointermove", "pointerdown", "keydown", "wheel"];
    for (const name of events) window.addEventListener(name, input, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    refresh();
    return () => {
      clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, input);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);

  useEffect(() => {
    if (!accountId || !isAccountSyncConfigured()) return;
    let live = true;
    let generation = 0;
    let shareId: string | null = null;
    let pending = false;
    async function pulse() {
      if (!shareId || pending || document.hidden || !navigator.onLine) return;
      const id = shareId;
      pending = true;
      try {
        const client = await getSupabaseClient();
        if (!live || shareId !== id) return;
        const { data, error } = await client.rpc("pulse_cuber_card", {
          p_share_id: id,
          p_input_age_seconds: Math.max(0, Math.floor((Date.now() - lastInput.current) / 1000)),
        });
        if (live && shareId === id && !error && data === false) shareId = null;
      } catch {
        // Presence expires without a heartbeat; never block the app.
      } finally {
        pending = false;
      }
    }
    function refreshCard() {
      const serial = ++generation;
      void readOwnedCuberCard(accountId!).then((card) => {
        if (!live || serial !== generation) return;
        shareId = card?.share_id ?? null;
        void pulse();
      }).catch(() => {});
    }
    function resume() { if (!document.hidden) void pulse(); }
    refreshCard();
    const interval = setInterval(resume, 45_000);
    window.addEventListener(CARD_CHANGED, refreshCard);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      live = false;
      clearInterval(interval);
      window.removeEventListener(CARD_CHANGED, refreshCard);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [accountId]);

  return activity;
}
