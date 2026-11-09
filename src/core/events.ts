export type EventId =
  | "222"
  | "333"
  | "444"
  | "555"
  | "666"
  | "777"
  | "pyram"
  | "skewb"
  | "minx"
  | "sq1"
  | "clock";

export interface PuzzleDefinition {
  id: EventId;
  name: string;
  shortName: string;
  category: "cubes" | "side" | "special";
  cubingPuzzleId: string;
  description: string;
  glyph: string;
}

export const PUZZLES: readonly PuzzleDefinition[] = [
  { id: "333", name: "3×3×3", shortName: "3×3", category: "cubes", cubingPuzzleId: "3x3x3", description: "Standard 3×3 Rubik’s cube", glyph: "3×3" },
  { id: "222", name: "2×2×2", shortName: "2×2", category: "cubes", cubingPuzzleId: "2x2x2", description: "Pocket 2×2 cube", glyph: "2×2" },
  { id: "444", name: "4×4×4", shortName: "4×4", category: "cubes", cubingPuzzleId: "4x4x4", description: "4×4 revenge cube", glyph: "4×4" },
  { id: "555", name: "5×5×5", shortName: "5×5", category: "cubes", cubingPuzzleId: "5x5x5", description: "5×5 professor cube", glyph: "5×5" },
  { id: "666", name: "6×6×6", shortName: "6×6", category: "cubes", cubingPuzzleId: "6x6x6", description: "6×6 V-cube", glyph: "6×6" },
  { id: "777", name: "7×7×7", shortName: "7×7", category: "cubes", cubingPuzzleId: "7x7x7", description: "7×7 big cube", glyph: "7×7" },
  { id: "pyram", name: "Pyraminx", shortName: "Pyra", category: "side", cubingPuzzleId: "pyraminx", description: "Tetrahedral puzzle", glyph: "▲" },
  { id: "skewb", name: "Skewb", shortName: "Skewb", category: "side", cubingPuzzleId: "skewb", description: "Corner-turning cube", glyph: "◇" },
  { id: "minx", name: "Megaminx", shortName: "Mega", category: "side", cubingPuzzleId: "megaminx", description: "12-sided dodecahedron", glyph: "⬠" },
  { id: "sq1", name: "Square-1", shortName: "Sq-1", category: "side", cubingPuzzleId: "square1", description: "Shape-shifting puzzle", glyph: "⧖" },
  { id: "clock", name: "Clock", shortName: "Clock", category: "special", cubingPuzzleId: "clock", description: "Two-sided 9-clock puzzle", glyph: "⏱" },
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
