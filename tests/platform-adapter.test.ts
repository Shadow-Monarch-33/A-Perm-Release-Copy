import { describe, expect, it } from "vitest";
import { detectPlatformKind, getPlatformAdapter } from "../src/platform";

describe("Platform Adapter Detection & Contract", () => {
  it("detects web, tauri, and capacitor runtimes accurately", () => {
    expect(detectPlatformKind({})).toBe("web");
    expect(detectPlatformKind(undefined)).toBe("web");
    expect(detectPlatformKind({ __TAURI_INTERNALS__: {} })).toBe("tauri");
    expect(detectPlatformKind({ __TAURI__: {} })).toBe("tauri");
    expect(
      detectPlatformKind({
        Capacitor: { isNativePlatform: () => true },
      }),
    ).toBe("capacitor");
    expect(
      detectPlatformKind({
        Capacitor: { isNativePlatform: () => false },
      }),
    ).toBe("web");
  });

  it("returns matching adapters with consistent native flags", () => {
    const web = getPlatformAdapter("web");
    const tauri = getPlatformAdapter("tauri");
    const cap = getPlatformAdapter("capacitor");

    expect(web.kind).toBe("web");
    expect(web.isNative).toBe(false);
    expect(tauri.kind).toBe("tauri");
    expect(tauri.isNative).toBe(true);
    expect(cap.kind).toBe("capacitor");
    expect(cap.isNative).toBe(true);
  });
});
