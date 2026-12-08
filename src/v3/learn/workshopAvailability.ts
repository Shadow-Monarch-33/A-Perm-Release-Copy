export const WORKSHOPS = [
  { id: "petrus", title: "Petrus", summary: "Build a corner block, extend it, then orient the remaining edges." },
  { id: "belt", title: "Belt", summary: "Solve the equator first, then finish the pieces above and below it." },
  { id: "lau", title: "Lau", summary: "Build around an offset cross, then align the block with a half-turn." },
  { id: "mehta", title: "Mehta", summary: "Build a flat first block and a belt, then finish with the 6CP route." },
  { id: "zb", title: "ZB", summary: "Orient the last-layer edges while inserting the final pair." },
  { id: "waterman", title: "Waterman", summary: "Solve the left layer, the opposite corners, then the remaining edges." },
  { id: "cfce", title: "CFCE", summary: "Build a cross and F2L pairs, then solve last-layer corners before edges." },
  { id: "heise", title: "Heise", summary: "Fit four squares together, orient the edges, and finish with a corner commutator." },
  { id: "yruru", title: "YruRU", summary: "Start with corner permutation and reduce the finish to R and U turns." },
  { id: "columns", title: "Columns First", summary: "Build four free pairs in Michael Gottlieb’s PCMS variant, then finish with PLL." },
  { id: "corners", title: "Corners First", summary: "Solve the corners, then the cap edges and equator in J. A. Storer’s route." },
] as const;

// The lessons stay in the codebase. Only development servers can opt into previewing them.
export const workshopPreviewEnabled =
  import.meta.env.DEV && import.meta.env.VITE_PREVIEW_UNRELEASED_WORKSHOPS === "1";

const workshopIds = new Set<string>(WORKSHOPS.map(({ id }) => id));

export function isComingSoonWorkshop(methodId: string): boolean {
  return !workshopPreviewEnabled && workshopIds.has(methodId);
}
