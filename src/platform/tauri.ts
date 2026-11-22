import type { PlatformAdapter } from "./types";
import { triggerBlobDownload } from "./web";

// shortcut: falls back to webview Blob download until @tauri-apps/plugin-dialog & plugin-fs are added in a release signing pass.
export const tauriPlatformAdapter: PlatformAdapter = {
  kind: "tauri",
  isNative: true,
  async saveJsonFile(filename, jsonText) {
    triggerBlobDownload(filename, jsonText);
  },
  async copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },
  openExternal(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  },
};
