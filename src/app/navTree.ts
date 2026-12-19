import type { AppDestination } from "./routePaths";

export interface NavLeafNode {
  id: string;
  label: string;
  path: string;
}

export interface NavDestinationNode {
  id: AppDestination;
  label: string;
  path: string;
  expandKey?: string;
  children?: readonly NavLeafNode[];
}

export const NAV_TREE: readonly NavDestinationNode[] = [
  {
    id: "timer",
    label: "Timer",
    path: "/timer",
  },
  {
    id: "practice",
    label: "Practice",
    path: "/practice",
    expandKey: "practice",
    children: [
      { id: "practice-recognition", label: "Recognition", path: "/practice/recognition" },
      { id: "practice-recall", label: "Algorithm Recall", path: "/practice/recall" },
      { id: "practice-execution", label: "Execution", path: "/practice/execution" },
    ],
  },
  {
    id: "compete",
    label: "Compete",
    path: "/compete/battle",
    expandKey: "compete",
    children: [
      { id: "compete-battle", label: "Live Battle", path: "/compete/battle" },
      { id: "compete-ghost", label: "Ghost Race", path: "/compete/ghost" },
      { id: "compete-challenges", label: "Challenges", path: "/compete/challenges" },
      { id: "compete-community", label: "Community", path: "/compete/community" },
    ],
  },
  {
    id: "progress",
    label: "Progress",
    path: "/progress",
    expandKey: "progress",
    children: [
      { id: "progress-summary", label: "Overview", path: "/progress" },
      { id: "progress-charts", label: "Charts", path: "/progress/charts" },
      { id: "progress-compare", label: "Comparisons", path: "/progress/compare" },
      { id: "progress-sessions", label: "Sessions", path: "/progress/sessions" },
    ],
  },
];

export const NAV_EXPANDED_STORAGE_KEY = "aperm-nav-expanded-v1";

function trimSlash(path: string): string {
  const clean = path.trim() || "/";
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function canonicalComparePath(path: string): string {
  const clean = trimSlash(path);
  if (clean === "/") return "/timer";
  if (clean === "/compete") return "/compete/battle";
  if (clean === "/practice") return "/practice/recognition";
  return clean;
}

export function isNavPathExactActive(targetPath: string, currentPath: string): boolean {
  const target = trimSlash(targetPath);
  const current = trimSlash(currentPath);
  if (target === "/timer" && (current === "/" || current === "/timer")) {
    return true;
  }
  if (target === "/compete/battle" && (current === "/compete" || current.startsWith("/compete/battle"))) {
    return true;
  }
  if (target === "/practice/recognition" && current === "/practice") {
    return true;
  }
  return current === target;
}

export function isNavNodeAncestor(targetPath: string, currentPath: string): boolean {
  const target = trimSlash(targetPath);
  const current = trimSlash(currentPath);
  if (isNavPathExactActive(target, current)) return false;
  if (target === "/compete/battle" && current.startsWith("/compete/")) {
    return true;
  }
  return current.startsWith(`${target}/`);
}

export function findAncestorExpandKeys(currentPath: string): string[] {
  const clean = trimSlash(currentPath);
  const keys: string[] = [];

  for (const dest of NAV_TREE) {
    if (!dest.expandKey) continue;
    const matchesDest =
      isNavPathExactActive(dest.path, clean) ||
      isNavNodeAncestor(dest.path, clean) ||
      (dest.id === "compete" && clean.startsWith("/compete")) ||
      (dest.id === "practice" && clean.startsWith("/practice")) ||
      (dest.id === "progress" && clean.startsWith("/progress"));

    if (matchesDest) {
      keys.push(dest.expandKey);
    }
  }

  return keys;
}

export function readStoredNavExpanded(
  storage?: Pick<Storage, "getItem"> | null,
): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(NAV_EXPANDED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function writeStoredNavExpanded(
  keys: readonly string[],
  storage?: Pick<Storage, "setItem"> | null,
): void {
  if (!storage) return;
  try {
    storage.setItem(NAV_EXPANDED_STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // ignore quota errors
  }
}
