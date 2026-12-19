/**
 * Cube notation reference shown in Learn → Cube notation.
 *
 * Each group is one kind of move (face turns, slices, wide moves, rotations).
 * Groups are added one at a time; the page renders whatever is listed here.
 */
export interface NotationMove {
  /** The written move, e.g. "R", "R'", "R2". */
  move: string;
  /** Plain-language meaning, e.g. "Right side clockwise". */
  meaning: string;
}

export interface NotationGroup {
  id: string;
  title: string;
  /** One or two sentences explaining the group. */
  intro: string;
  moves: readonly NotationMove[];
}

export const NOTATION_PATH = "/learn/notation";

/** Move letters that open the 3D cube when picked (covers X, X' and X2). */
export const CUBE_MOVE_LETTERS: ReadonlySet<string> = new Set([
  "R", "L", "U", "D", "F", "B",
  "M", "E", "S",
  "r", "l", "u", "d", "f", "b",
  "x", "y", "z",
]);

/** True when this move (e.g. "R'", "M2") can be shown on the 3D cube. */
export function hasCube(move: string): boolean {
  return CUBE_MOVE_LETTERS.has(move.replace(/['2]+$/, ""));
}

const FACES = [
  { letter: "R", name: "Right" },
  { letter: "L", name: "Left" },
  { letter: "U", name: "Up (top)" },
  { letter: "D", name: "Down (bottom)" },
  { letter: "F", name: "Front" },
  { letter: "B", name: "Back" },
] as const;

/** Builds X, X' and X2 for one layer. */
function withVariants(letter: string, name: string): NotationMove[] {
  return [
    { move: letter, meaning: `${name}, clockwise` },
    { move: `${letter}'`, meaning: `${name}, counter-clockwise` },
    { move: `${letter}2`, meaning: `${name}, half turn (180°)` },
  ];
}

/** Builds X, X' and X2 for a layer that turns the same way as another face. */
function followVariants(letter: string, name: string, follows: string): NotationMove[] {
  return [
    { move: letter, meaning: `${name}, same way as ${follows}` },
    { move: `${letter}'`, meaning: `${name}, same way as ${follows}'` },
    { move: `${letter}2`, meaning: `${name}, half turn like ${follows}2` },
  ];
}

export const NOTATION_GROUPS: readonly NotationGroup[] = [
  {
    id: "faces",
    title: "Face turns",
    intro:
      "Each letter turns one outer side. Clockwise means clockwise as if you were looking straight at that side. A ' (prime) turns it the other way, and a 2 turns it twice. A number after parentheses repeats the entire group: (R U R' U')2 means do those four moves twice.",
    moves: FACES.flatMap(({ letter, name }) => withVariants(letter, name)),
  },
  {
    id: "slices",
    title: "Middle slice moves",
    intro:
      "These turn only the middle layer, between two outer sides. M turns the same way as L, E turns the same way as D, and S turns the same way as F.",
    moves: [
      ...followVariants("M", "Middle slice", "L"),
      ...followVariants("E", "Equator slice", "D"),
      ...followVariants("S", "Standing slice", "F"),
    ],
  },
  {
    id: "wide",
    title: "Wide moves",
    intro:
      "A lowercase letter turns the outer side and the middle layer next to it together (two layers). Some sites write them with a w instead, so r is the same as Rw.",
    moves: FACES.flatMap(({ letter, name }) =>
      withVariants(letter.toLowerCase(), `${name.split(" ")[0]} two layers`),
    ),
  },
  {
    id: "rotations",
    title: "Rotations",
    intro:
      "These turn the whole cube in your hands, so no pieces move against each other. x turns it the same way as R, y the same way as U, and z the same way as F.",
    moves: [
      ...followVariants("x", "Whole cube", "R"),
      ...followVariants("y", "Whole cube", "U"),
      ...followVariants("z", "Whole cube", "F"),
    ],
  },
];
