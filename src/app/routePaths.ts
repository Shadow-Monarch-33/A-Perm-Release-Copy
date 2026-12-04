export type AppDestination =
  | "timer"
  | "algorithms"
  | "practice"
  | "compete"
  | "progress";

export type PracticeRouteMode = "recognition" | "recall" | "execution";
export type CompeteRouteSubmode = "battle" | "ghost" | "challenges" | "community";
export type ProgressRouteSubview = "summary" | "charts" | "compare" | "sessions";

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === "/") return "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function destinationFromPathname(pathname: string): AppDestination {
  const path = normalizePathname(pathname);
  if (path === "/" || path === "/timer" || path.startsWith("/timer/")) {
    return "timer";
  }
  if (path === "/algorithms" || path.startsWith("/algorithms/")) {
    return "algorithms";
  }
  if (path === "/practice" || path.startsWith("/practice/")) {
    return "practice";
  }
  if (path === "/compete" || path.startsWith("/compete/")) {
    return "compete";
  }
  if (path === "/progress" || path.startsWith("/progress/")) {
    return "progress";
  }
  return "timer";
}

export function pathForDestination(destination: AppDestination): string {
  switch (destination) {
    case "timer":
      return "/timer";
    case "algorithms":
      return "/algorithms";
    case "practice":
      return "/practice";
    case "compete":
      return "/compete/battle";
    case "progress":
      return "/progress";
  }
}

export function practiceModeFromPathname(
  pathname: string,
): PracticeRouteMode | null {
  const path = normalizePathname(pathname);
  if (path === "/practice/execution") return "execution";
  if (path === "/practice/recall") return "recall";
  if (path === "/practice/recognition") return "recognition";
  return null;
}

export function pathForPracticeMode(mode: PracticeRouteMode): string {
  return `/practice/${mode}`;
}

export function competeSubmodeFromPathname(
  pathname: string,
): CompeteRouteSubmode {
  const path = normalizePathname(pathname);
  if (path === "/compete/challenges" || path.startsWith("/compete/challenges/")) {
    return "challenges";
  }
  if (path === "/compete/ghost" || path.startsWith("/compete/ghost/")) {
    return "ghost";
  }
  if (path === "/compete/community" || path.startsWith("/compete/community/")) {
    return "community";
  }
  return "battle";
}

export function pathForCompeteSubmode(submode: CompeteRouteSubmode): string {
  switch (submode) {
    case "battle":
      return "/compete/battle";
    case "ghost":
      return "/compete/ghost";
    case "challenges":
      return "/compete/challenges";
    case "community":
      return "/compete/community";
  }
}

export function roomCodeFromPathname(pathname: string): string | null {
  const path = normalizePathname(pathname);
  const match = /^\/compete\/battle\/([A-Za-z0-9]{6})(?:\/|$)/.exec(path);
  return match ? match[1].toUpperCase() : null;
}

export function progressSubviewFromPathname(
  pathname: string,
): ProgressRouteSubview {
  const path = normalizePathname(pathname);
  if (path === "/progress/charts" || path.startsWith("/progress/charts/")) {
    return "charts";
  }
  if (path === "/progress/compare" || path.startsWith("/progress/compare/")) {
    return "compare";
  }
  if (path === "/progress/sessions" || path.startsWith("/progress/sessions/")) {
    return "sessions";
  }
  return "summary";
}

export type LegalSection =
  | "privacy"
  | "terms"
  | "community"
  | "licenses"
  | "contact";

export function isLegalPath(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return path === "/legal" || path.startsWith("/legal/");
}

export function isProfilePath(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return path === "/profile" || path.startsWith("/profile/");
}

export function legalSectionFromPathname(pathname: string): LegalSection {
  const path = normalizePathname(pathname);
  if (path === "/legal/terms") return "terms";
  if (path === "/legal/community") return "community";
  if (path === "/legal/licenses") return "licenses";
  if (path === "/legal/contact") return "contact";
  return "privacy";
}

export function pathForLegalSection(section: LegalSection): string {
  return `/legal/${section}`;
}

export function pathForProgressSubview(subview: ProgressRouteSubview): string {
  return subview === "summary" ? "/progress" : `/progress/${subview}`;
}

export type V3Mode = "solve" | "learn" | "train" | "race" | "me";

export function isV2Path(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return path === "/v2" || path.startsWith("/v2/");
}

export function stripV2Prefix(pathname: string): string {
  const path = normalizePathname(pathname);
  if (path === "/v2") return "/";
  if (path.startsWith("/v2/")) return path.slice(3) || "/";
  return path;
}

export function isLegacyV3ProfilePath(pathname: string): boolean {
  const path = normalizePathname(pathname);
  return path === "/me" || path.startsWith("/me/") || path === "/progress" || path.startsWith("/progress/");
}

export function profileAnalyticsSubviewFromPath(pathname: string): ProgressRouteSubview {
  const path = normalizePathname(pathname).replace(/^\/(?:me|profile)(?=\/|$)/, "/progress");
  return progressSubviewFromPathname(path);
}

export function pathForProfileAnalytics(subview: ProgressRouteSubview): string {
  return subview === "summary" ? "/profile" : `/profile/${subview}`;
}

export function v3ModeFromPathname(pathname: string): V3Mode {
  const path = normalizePathname(pathname);
  if (path === "/learn" || path.startsWith("/learn/") || path === "/algorithms" || path.startsWith("/algorithms/")) {
    return "learn";
  }
  if (path === "/train" || path.startsWith("/train/") || path === "/practice" || path.startsWith("/practice/")) {
    return "train";
  }
  if (path === "/race" || path.startsWith("/race/") || path === "/compete" || path.startsWith("/compete/")) {
    return "race";
  }
  if (isProfilePath(path) || isLegacyV3ProfilePath(path)) {
    return "me";
  }
  return "solve";
}

export function pathForV3Mode(mode: V3Mode): string {
  switch (mode) {
    case "solve":
      return "/solve";
    case "learn":
      return "/learn";
    case "train":
      return "/train";
    case "race":
      return "/race";
    case "me":
      return "/profile";
  }
}

export function trainModeFromPathname(pathname: string): PracticeRouteMode {
  const path = normalizePathname(pathname);
  if (path === "/train/execution" || path === "/practice/execution") return "execution";
  if (path === "/train/recall" || path === "/practice/recall") return "recall";
  return "recognition";
}

export function raceSubmodeFromPathname(pathname: string): CompeteRouteSubmode {
  const path = normalizePathname(pathname);
  if (path === "/race/ghost" || path.startsWith("/race/ghost/") || path === "/compete/ghost") {
    return "ghost";
  }
  if (path === "/race/challenges" || path.startsWith("/race/challenges/") || path === "/compete/challenges") {
    return "challenges";
  }
  if (path === "/race/community" || path.startsWith("/race/community/") || path === "/compete/community") {
    return "community";
  }
  return "battle";
}

export function v3RoomCodeFromPathname(pathname: string): string | null {
  const path = normalizePathname(pathname);
  const m = /^\/(?:race|compete)\/battle\/([A-Za-z0-9]{6})(?:\/|$)/.exec(path);
  return m ? m[1].toUpperCase() : null;
}
