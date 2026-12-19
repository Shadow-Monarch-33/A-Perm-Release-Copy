let initialized = false;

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

  // Registration must never reload a running solve or battle on controller change.
  // A failed install must leave the current page and offline worker usable.
  void navigator.serviceWorker.register("/sw.js").catch(() => {
    initialized = false;
  });
}
