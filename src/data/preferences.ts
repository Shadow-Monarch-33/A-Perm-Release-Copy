import { isEventId, type EventId } from "../core/events";

export type Preferences = {
  version: 1;
  inspectionEnabled: boolean;
  holdMs: 200 | 300 | 500;
  hideRunningTime: boolean;
  inspectionWarnings: boolean;
  warningSound: boolean;
  warningVolume: number;
  sidebarCollapsed: boolean;
  theme: "system" | "light" | "dark";
  currentEvent: EventId;
  sharePublicSolves: boolean;
  publicDisplayName: string;
};

export const defaultPreferences: Preferences = {
  version: 1,
  inspectionEnabled: false,
  holdMs: 300,
  hideRunningTime: false,
  inspectionWarnings: true,
  warningSound: false,
  warningVolume: 80,
  sidebarCollapsed: false,
  theme: "system",
  currentEvent: "333",
  sharePublicSolves: false,
  publicDisplayName: "",
};

export const preferencesKey = "cubelab-preferences";

export function normalizePreferences(value: unknown): Preferences {
  if (
    !value ||
    typeof value !== "object" ||
    (value as { version?: unknown }).version !== 1
  )
    return { ...defaultPreferences };
  const p = value as Record<string, unknown>;
  return {
    version: 1,
    inspectionEnabled:
      typeof p.inspectionEnabled === "boolean" ? p.inspectionEnabled : false,
    holdMs: p.holdMs === 200 || p.holdMs === 500 ? p.holdMs : 300,
    hideRunningTime:
      typeof p.hideRunningTime === "boolean" ? p.hideRunningTime : false,
    inspectionWarnings:
      typeof p.inspectionWarnings === "boolean" ? p.inspectionWarnings : true,
    warningSound: typeof p.warningSound === "boolean" ? p.warningSound : false,
    warningVolume:
      typeof p.warningVolume === "number" && Number.isFinite(p.warningVolume)
        ? Math.min(100, Math.max(0, Math.round(p.warningVolume)))
        : 80,
    sidebarCollapsed: typeof p.sidebarCollapsed === "boolean" ? p.sidebarCollapsed : false,
    theme: p.theme === "light" || p.theme === "dark" ? p.theme : "system",
    currentEvent: isEventId(p.currentEvent) ? p.currentEvent : "333",
    sharePublicSolves:
      typeof p.sharePublicSolves === "boolean" ? p.sharePublicSolves : false,
    publicDisplayName:
      typeof p.publicDisplayName === "string"
        ? p.publicDisplayName.slice(0, 32)
        : "",
  };
}

export function readPreferences(
  storage: Pick<Storage, "getItem">,
): Preferences {
  const value = storage.getItem(preferencesKey);
  if (value !== null) {
    try {
      return normalizePreferences(JSON.parse(value));
    } catch {
      return { ...defaultPreferences };
    }
  }
  const legacy = storage.getItem("cubelab-theme");
  return {
    ...defaultPreferences,
    theme: legacy === "light" || legacy === "dark" ? legacy : "system",
  };
}
