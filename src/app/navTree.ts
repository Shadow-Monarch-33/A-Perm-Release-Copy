import type { AppDestination } from "./routePaths";

export interface NavLeafNode {
  id: string;
  label: string;
  path: string;
}

export interface NavMethodNode {
  id: string;
  label: string;
  path: string;
  stages?: readonly NavLeafNode[];
}

export interface NavDestinationNode {
  id: AppDestination;
  label: string;
  path: string;
  expandKey?: string;
  methods?: readonly NavMethodNode[];
  children?: readonly NavLeafNode[];
}

export const NAV_TREE: readonly NavDestinationNode[] = [
  {
    id: "timer",
    label: "Timer",
    path: "/timer",
  },
  ...(import.meta.env.DEV ? [
    {
      id: "algorithms",
      label: "Algorithms",
      path: "/algorithms",
      expandKey: "algorithms",
      methods: [
        {
          id: "cfop",
          label: "CFOP",
          path: "/algorithms/cfop",
          stages: [
            { id: "cfop-cross", label: "Cross", path: "/algorithms/cfop/cross" },
            { id: "cfop-f2l", label: "F2L", path: "/algorithms/cfop/f2l" },
            { id: "cfop-oll", label: "OLL", path: "/algorithms/cfop/oll" },
            { id: "cfop-pll", label: "PLL", path: "/algorithms/cfop/pll" },
          ],
        },
        {
          id: "roux",
          label: "Roux",
          path: "/algorithms/roux",
          stages: [
            { id: "roux-fb", label: "First Block", path: "/algorithms/roux/fb" },
            { id: "roux-sb", label: "Second Block", path: "/algorithms/roux/sb" },
            { id: "roux-cmll", label: "CMLL", path: "/algorithms/roux/cmll" },
            { id: "roux-lse", label: "LSE", path: "/algorithms/roux/lse" },
          ],
        },
        {
          id: "zz",
          label: "ZZ",
          path: "/algorithms/zz",
          stages: [
            { id: "zz-eocross", label: "EOCross", path: "/algorithms/zz/eocross" },
            { id: "zz-f2l", label: "ZZ F2L", path: "/algorithms/zz/f2l" },
            { id: "zz-ll", label: "Last Layer", path: "/algorithms/zz/ll" },
          ],
        },
        {
          id: "lbl",
          label: "Beginner LBL",
          path: "/algorithms/lbl",
          stages: [
            { id: "lbl-cross", label: "Cross", path: "/algorithms/lbl/cross" },
            { id: "lbl-corners", label: "Corners", path: "/algorithms/lbl/corners" },
            { id: "lbl-middle", label: "Middle", path: "/algorithms/lbl/middle" },
            { id: "lbl-yc", label: "Yellow Cross", path: "/algorithms/lbl/yellow-cross" },
            { id: "lbl-yf", label: "Yellow Face", path: "/algorithms/lbl/yellow-face" },
            { id: "lbl-pc", label: "Corner Positions", path: "/algorithms/lbl/position-corners" },
            { id: "lbl-pe", label: "Edge Positions", path: "/algorithms/lbl/position-edges" },
          ],
        },
        {
          id: "other-methods",
          label: "Other methods",
          path: "/algorithms",
          stages: [
            { id: "petrus", label: "Petrus", path: "/algorithms/petrus" },
            { id: "belt", label: "Belt", path: "/algorithms/belt" },
            { id: "mehta", label: "Mehta", path: "/algorithms/mehta" },
            { id: "zb", label: "ZB", path: "/algorithms/zb" },
            { id: "lib-f2l", label: "F2L Collection", path: "/algorithms/library/f2l" },
            { id: "lib-cmll", label: "CMLL Collection", path: "/algorithms/library/cmll" },
            { id: "lib-coll", label: "COLL Collection", path: "/algorithms/library/coll" },
          ],
        },
      ],
    },
  ] satisfies NavDestinationNode[] : []),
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
      (dest.id === "progress" && clean.startsWith("/progress")) ||
      (dest.id === "algorithms" && clean.startsWith("/algorithms"));

    if (matchesDest) {
      keys.push(dest.expandKey);
      if (dest.methods) {
        for (const method of dest.methods) {
          if (method.id === "other-methods") {
            const hasStage = method.stages?.some(
              (st) => isNavPathExactActive(st.path, clean) || isNavNodeAncestor(st.path, clean),
            );
            if (hasStage) keys.push(`algorithms:${method.id}`);
          } else if (
            clean === method.path ||
            clean.startsWith(`${method.path}/`)
          ) {
            keys.push(`algorithms:${method.id}`);
          }
        }
      }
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
