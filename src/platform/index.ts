import { capacitorPlatformAdapter } from "./capacitor";
import { tauriPlatformAdapter } from "./tauri";
import type { PlatformAdapter, PlatformKind } from "./types";
import { webPlatformAdapter } from "./web";

export type { PlatformAdapter, PlatformKind };

export function detectPlatformKind(
  win: Record<string, unknown> | undefined = typeof window !== "undefined"
    ? (window as unknown as Record<string, unknown>)
    : undefined,
): PlatformKind {
  if (!win) return "web";
  if ("__TAURI_INTERNALS__" in win || "__TAURI__" in win) {
    return "tauri";
  }
  const cap = win.Capacitor as { isNativePlatform?: () => boolean } | undefined;
  if (cap?.isNativePlatform?.()) {
    return "capacitor";
  }
  return "web";
}

export function getPlatformAdapter(
  kind: PlatformKind = detectPlatformKind(),
): PlatformAdapter {
  switch (kind) {
    case "tauri":
      return tauriPlatformAdapter;
    case "capacitor":
      return capacitorPlatformAdapter;
    default:
      return webPlatformAdapter;
  }
}
