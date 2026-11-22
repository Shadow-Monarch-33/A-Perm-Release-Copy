export type PlatformKind = "web" | "tauri" | "capacitor";

export interface PlatformAdapter {
  readonly kind: PlatformKind;
  readonly isNative: boolean;
  saveJsonFile(filename: string, jsonText: string): Promise<void>;
  copyText(text: string): Promise<boolean>;
  openExternal(url: string): void;
}
