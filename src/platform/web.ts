import type { PlatformAdapter } from "./types";

export function triggerBlobDownload(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const webPlatformAdapter: PlatformAdapter = {
  kind: "web",
  isNative: false,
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
