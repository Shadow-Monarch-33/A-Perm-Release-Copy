/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from "virtual:pwa-register";

export interface PwaUpdateSnapshot {
  needRefresh: boolean;
  offlineReady: boolean;
  applying: boolean;
}

type Listener = () => void;

let snapshot: PwaUpdateSnapshot = {
  needRefresh: false,
  offlineReady: false,
  applying: false,
};

const listeners = new Set<Listener>();
let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;

function emit(patch: Partial<PwaUpdateSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) {
    listener();
  }
}

function isNativeWrapper(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  if ("__TAURI_INTERNALS__" in w || "__TAURI__" in w) return true;
  const cap = w.Capacitor as { isNativePlatform?: () => boolean } | undefined;
  return Boolean(cap?.isNativePlatform?.());
}

export function initPwaRegistration(): void {
  if (initialized || typeof window === "undefined") return;
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;
  if (isNativeWrapper()) return;
  initialized = true;

  updateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      emit({ needRefresh: true });
    },
    onOfflineReady() {
      emit({ offlineReady: true });
    },
  });
}

export function getPwaSnapshot(): PwaUpdateSnapshot {
  return snapshot;
}

export function subscribePwa(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function applyPwaUpdate(): Promise<void> {
  if (!updateFn || snapshot.applying) return;
  emit({ applying: true });
  try {
    await updateFn(true);
  } catch {
    emit({ applying: false });
  }
}

export function dismissPwaUpdate(): void {
  emit({ needRefresh: false, offlineReady: false });
}
