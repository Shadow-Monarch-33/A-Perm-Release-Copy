import type { PlatformAdapter } from "./types";
import { triggerBlobDownload } from "./web";

// shortcut: uses Web Share API when available with Blob fallback until @capacitor/filesystem & @capacitor/share are added during iOS/Android native packaging.
export const capacitorPlatformAdapter: PlatformAdapter = {
  kind: "capacitor",
  isNative: true,
  async saveJsonFile(filename, jsonText) {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof File !== "undefined"
    ) {
      const file = new File([jsonText], filename, { type: "application/json" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: filename });
          return;
        } catch {
          // Fall back to standard download if share sheet is dismissed/unavailable
        }
      }
    }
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
