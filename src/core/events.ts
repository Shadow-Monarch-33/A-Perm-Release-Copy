export type EventId =
  | "222"
  | "333"
  | "444"
  | "555"
  | "666"
  | "777"
  | "333bf"
  | "333oh"
  | "clock"
  | "minx"
  | "pyram"
  | "skewb"
  | "fto"
  | "sq1"
  | "444bf"
  | "555bf";

export type PendingEventId = "333fm" | "333mbf";

export interface PuzzleDefinition {
  id: EventId;
  name: string;
  shortName: string;
  category: "cubes" | "side" | "special";
  cubingPuzzleId: string;
  description: string;
  glyph: string;
  officialWca: boolean;
  wcaDebut?: string;
}

export interface PendingEventDefinition {
  id: PendingEventId;
  name: string;
  shortName: string;
  glyph: string;
  badge: string;
  description: string;
}

export const PUZZLES: readonly PuzzleDefinition[] = [
  { id: "333", name: "3×3×3", shortName: "3×3", category: "cubes", cubingPuzzleId: "3x3x3", description: "Standard 3×3×3 cube", glyph: "3×3", officialWca: true },
  { id: "222", name: "2×2×2", shortName: "2×2", category: "cubes", cubingPuzzleId: "2x2x2", description: "Pocket 2×2 cube", glyph: "2×2", officialWca: true },
  { id: "444", name: "4×4×4", shortName: "4×4", category: "cubes", cubingPuzzleId: "4x4x4", description: "4×4 revenge cube", glyph: "4×4", officialWca: true },
  { id: "555", name: "5×5×5", shortName: "5×5", category: "cubes", cubingPuzzleId: "5x5x5", description: "5×5 professor cube", glyph: "5×5", officialWca: true },
  { id: "666", name: "6×6×6", shortName: "6×6", category: "cubes", cubingPuzzleId: "6x6x6", description: "6×6×6 cube", glyph: "6×6", officialWca: true },
  { id: "777", name: "7×7×7", shortName: "7×7", category: "cubes", cubingPuzzleId: "7x7x7", description: "7×7 big cube", glyph: "7×7", officialWca: true },
  { id: "333bf", name: "3×3 BLD", shortName: "3BLD", category: "special", cubingPuzzleId: "3x3x3", description: "3×3×3 Blindfolded", glyph: "3B", officialWca: true },
  { id: "333oh", name: "3×3 OH", shortName: "OH", category: "cubes", cubingPuzzleId: "3x3x3", description: "3×3×3 One-Handed", glyph: "OH", officialWca: true },
  { id: "clock", name: "Clock", shortName: "Clock", category: "special", cubingPuzzleId: "clock", description: "Two-sided 9-clock puzzle", glyph: "⏱", officialWca: true },
  { id: "minx", name: "Megaminx", shortName: "Mega", category: "side", cubingPuzzleId: "megaminx", description: "12-sided dodecahedron", glyph: "⬠", officialWca: true },
  { id: "pyram", name: "Pyraminx", shortName: "Pyra", category: "side", cubingPuzzleId: "pyraminx", description: "Tetrahedral puzzle", glyph: "▲", officialWca: true },
  { id: "skewb", name: "Skewb", shortName: "Skewb", category: "side", cubingPuzzleId: "skewb", description: "Corner-turning cube", glyph: "◇", officialWca: true },
  { id: "fto", name: "FTO", shortName: "FTO", category: "side", cubingPuzzleId: "fto", description: "Face-Turning Octahedron · WCA competitions from January 2, 2027", glyph: "◈", officialWca: false, wcaDebut: "2027-01-02" },
  { id: "sq1", name: "Square-1", shortName: "Sq-1", category: "side", cubingPuzzleId: "square1", description: "Shape-shifting puzzle", glyph: "⧖", officialWca: true },
  { id: "444bf", name: "4×4 BLD", shortName: "4BLD", category: "special", cubingPuzzleId: "4x4x4", description: "4×4×4 Blindfolded", glyph: "4B", officialWca: true },
  { id: "555bf", name: "5×5 BLD", shortName: "5BLD", category: "special", cubingPuzzleId: "5x5x5", description: "5×5×5 Blindfolded", glyph: "5B", officialWca: true },
] as const;

export const PENDING_EVENTS: readonly PendingEventDefinition[] = [
  {
    id: "333fm",
    name: "3×3 FMC",
    shortName: "FMC",
    glyph: "FM",
    badge: "Move-count · Pending",
    description: "Fewest Moves requires move-count scoring rather than stopwatch timing.",
  },
  {
    id: "333mbf",
    name: "3×3 Multi-BLD",
    shortName: "MBLD",
    glyph: "MB",
    badge: "Multi-attempt · Pending",
    description: "Multi-Blind requires multi-cube attempt and points scoring.",
  },
] as const;

export const EVENT_SELECTOR_ORDER: readonly (EventId | PendingEventId)[] = [
  "333",
  "222",
  "444",
  "555",
  "666",
  "777",
  "333bf",
  "333fm",
  "333oh",
  "clock",
  "minx",
  "pyram",
  "skewb",
  "fto",
  "sq1",
  "444bf",
  "555bf",
  "333mbf",
] as const;

/** Core events accepted by the multiplayer battle worker protocol. */
export const BATTLE_EVENT_IDS: readonly EventId[] = [
  "333",
  "222",
  "444",
  "555",
  "666",
  "777",
  "pyram",
  "skewb",
  "minx",
  "sq1",
  "clock",
] as const;

const VALID_EVENT_IDS = new Set<string>(PUZZLES.map((p) => p.id));

export function isEventId(value: unknown): value is EventId {
  return typeof value === "string" && VALID_EVENT_IDS.has(value);
}

export function getPuzzle(id: EventId): PuzzleDefinition {
  const puzzle = PUZZLES.find((p) => p.id === id);
  if (!puzzle) {
    throw new Error(`Unknown puzzle event: ${id}`);
  }
  return puzzle;
}
