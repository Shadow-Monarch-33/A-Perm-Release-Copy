import { useEffect, useRef, useState } from "react";
import { getSupabaseClient, isAccountSyncConfigured } from "../../accounts/supabaseClient";

export const ACTIVITY_MODES = ["automatic", "online", "idle", "away", "dnd", "invisible"] as const;
export type CuberActivityMode = (typeof ACTIVITY_MODES)[number];
export type CuberActivity = Exclude<CuberActivityMode, "automatic" | "invisible"> | "offline";
export const ACTIVITY_LABEL = { automatic: "Automatic", online: "Online", idle: "Idle", away: "Away", dnd: "Do Not Disturb", invisible: "Invisible", offline: "Offline" } as const;

export function useCuberActivityPreference(accountId: string | undefined) {
  const [saved, setSaved] = useState<{ accountId: string; mode: CuberActivityMode }>();
  const [pendingFor, setPendingFor] = useState<string>();
  const [errorFor, setErrorFor] = useState<string>();
  const request = useRef(0);
  const pending = accountId !== undefined && pendingFor === accountId;

  useEffect(() => {
    if (!accountId || !isAccountSyncConfigured()) return;
    let active = true;
    async function refresh() {
      const serial = ++request.current;
      try {
        const client = await getSupabaseClient();
        const { data, error } = await client.from("cuber_activity_preferences")
          .select("mode").eq("owner_id", accountId!).maybeSingle();
        if (error) throw error;
        if (active && serial === request.current) {
          const mode = ACTIVITY_MODES.find((value) => value === data?.mode) ?? "automatic";
          setSaved({ accountId: accountId!, mode });
          setErrorFor(undefined);
        }
      } catch {
        if (active && serial === request.current) setErrorFor(accountId);
      }
    }
    if (!pending) {
      void refresh();
      window.addEventListener("focus", refresh);
      window.addEventListener("online", refresh);
    }
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [accountId, pending]);

  async function setMode(mode: CuberActivityMode) {
    if (!accountId || pending) return false;
    ++request.current;
    setPendingFor(accountId);
    setErrorFor(undefined);
    try {
      const client = await getSupabaseClient();
      const { error } = await client.rpc("set_cuber_activity", { p_owner_id: accountId, p_mode: mode });
      if (error) throw error;
      setSaved({ accountId, mode });
      return true;
    } catch {
      setErrorFor(accountId);
      return false;
    } finally {
      setPendingFor((id) => id === accountId ? undefined : id);
    }
  }

  return {
    mode: saved?.accountId === accountId ? saved?.mode ?? "automatic" : "automatic",
    pending,
    error: Boolean(accountId && accountId === errorFor),
    setMode,
  };
}

export type CuberActivityPreference = ReturnType<typeof useCuberActivityPreference>;
const IDLE_MS = 5 * 60 * 1000;
const CARD_CHANGED = "aperm:public-card-changed";
const NOTE_CHANGED = "aperm:status-note-changed";

export interface OwnedCuberCard {
  share_id: string;
  display_name: string;
}

export interface OwnedStatusNote {
  status_note: string;
  status_color?: string | null;
  note_expires_at: string;
  note_duration_minutes: number;
}

export interface PublicCuberCard {
  display_name: string;
  status_note: string;
  status_color?: string | null;
  activity: CuberActivity;
}

export async function readOwnedCuberCard(accountId: string): Promise<OwnedCuberCard | null> {
  const client = await getSupabaseClient();
  const { data, error } = await client.from("public_cuber_cards")
    .select("share_id, display_name")
    .eq("owner_id", accountId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function readOwnedStatusNote(accountId: string): Promise<OwnedStatusNote | null> {
  const client = await getSupabaseClient();
  const result = await client.from("cuber_status_notes")
    .select("status_note, note_expires_at, note_duration_minutes, status_color")
    .eq("owner_id", accountId)
    .maybeSingle();
  if (result.error?.code === "42703") {
    const { data, error } = await client.from("cuber_status_notes")
      .select("status_note, note_expires_at, note_duration_minutes").eq("owner_id", accountId).maybeSingle();
    if (error) throw error;
    return data;
  }
  if (result.error) throw result.error;
  return result.data;
}

export function notifyCuberStatusChanged() {
  window.dispatchEvent(new Event(NOTE_CHANGED));
}

export async function readPublicCuberCard(shareId: string): Promise<PublicCuberCard | null> {
  const client = await getSupabaseClient();
  const withColor = await client.rpc("read_cuber_card_with_status_color", { p_share_id: shareId }).maybeSingle();
  const { data, error } = withColor.error?.code === "PGRST202"
    ? await client.rpc("read_cuber_card", { p_share_id: shareId }).maybeSingle() : withColor;
  if (error) throw error;
  return data as PublicCuberCard | null;
}

export function notifyCuberCardChanged() {
  window.dispatchEvent(new Event(CARD_CHANGED));
}

export function useOwnedStatusNote(accountId: string | undefined) {
  const [note, setNote] = useState<{ accountId: string; text: string; color?: string | null }>();
  useEffect(() => {
    if (!accountId || !isAccountSyncConfigured()) return;
    let live = true;
    let generation = 0;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    function refresh() {
      const serial = ++generation;
      void readOwnedStatusNote(accountId!).then((card) => {
        if (!live || serial !== generation) return;
        clearTimeout(expiry);
        const remaining = card?.note_expires_at ? Date.parse(card.note_expires_at) - Date.now() : 0;
        const text = remaining > 0 ? card!.status_note : "";
        setNote({ accountId: accountId!, text, color: text ? card?.status_color : null });
        if (text) expiry = setTimeout(() => {
          if (remaining > 2_000_000_000) refresh();
          else setNote({ accountId: accountId!, text: "" });
        }, Math.min(remaining, 2_000_000_000));
      }).catch(() => {});
    }
    refresh();
    window.addEventListener(NOTE_CHANGED, refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      live = false;
      clearTimeout(expiry);
      window.removeEventListener(NOTE_CHANGED, refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [accountId]);
  return note?.accountId === accountId ? { text: note?.text ?? "", color: note?.color } : { text: "", color: null };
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
    let pending = false;
    let lastSuccess = 0;
    let failures = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    function scheduleRetry() {
      if (live && navigator.onLine && !document.hidden && ++failures <= 3) {
        clearTimeout(retry);
        retry = setTimeout(() => void pulse(), 5_000);
      }
    }
    async function pulse() {
      if (!live || pending || !navigator.onLine || Date.now() - lastSuccess < 12_000) return;
      pending = true;
      try {
        const client = await getSupabaseClient();
        if (!live) return;
        const { data: { session } } = await client.auth.getSession();
        if (!live || !navigator.onLine) return;
        if (session?.user.id !== accountId) { scheduleRetry(); return; }
        // Background tabs can keep the account connected, but don’t claim
        // new input. A visible tab's newer input wins on the server.
        const inputAge = Math.floor((Date.now() - lastInput.current) / 1000);
        const { error } = await client.rpc("pulse_account_presence", {
          p_input_age_seconds: Math.min(3600, Math.max(document.hidden ? IDLE_MS / 1000 : 0, inputAge)),
        });
        if (error) { scheduleRetry(); return; }
        lastSuccess = Date.now();
        failures = 0;
        clearTimeout(retry);
      } catch {
        // Never block the app or publish a guess if the service is unavailable.
        scheduleRetry();
      } finally {
        pending = false;
      }
    }
    const input = () => { if (!document.hidden) void pulse(); };
    const resume = () => {
      if (document.hidden) return;
      failures = 0;
      const wait = lastSuccess + 12_000 - Date.now();
      if (wait > 0) {
        clearTimeout(retry);
        retry = setTimeout(() => void pulse(), wait + 1);
      } else {
        void pulse();
      }
    };
    void pulse();
    const interval = setInterval(() => void pulse(), 45_000);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("online", resume);
    window.addEventListener("pointerdown", input, { passive: true });
    window.addEventListener("keydown", input, { passive: true });
    document.addEventListener("visibilitychange", resume);
    return () => {
      live = false;
      clearTimeout(retry);
      clearInterval(interval);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("pointerdown", input);
      window.removeEventListener("keydown", input);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [accountId]);

  return activity;
}
