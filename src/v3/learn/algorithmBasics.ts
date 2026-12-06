/**
 * Short algorithms ("triggers") every cuber meets early on, shown in
 * Learn → Algorithm Basics. Each one can be played on the 3D cube.
 */
export interface BasicAlg {
  id: string;
  name: string;
  /** Space-separated moves, e.g. "R U R' U'". */
  alg: string;
  /** One or two plain sentences on what it is and where it's used. */
  about: string;
}

export const ALGORITHM_BASICS_PATH = "/learn/algorithm-basics";

export const BASIC_ALGS: readonly BasicAlg[] = [
  {
    id: "sexy",
    name: "Sexy move",
    alg: "R U R' U'",
    about:
      "The most common trigger in cubing. It shows up all over F2L, OLL and PLL. Do it 6 times in a row and the cube is solved again.",
  },
  {
    id: "inverse-sexy",
    name: "Inverse Sexy",
    alg: "U R U' R'",
    about:
      "The Sexy move backwards. Doing it right after R U R' U' puts the cube back.",
  },
  {
    id: "left-sexy",
    name: "Left Sexy",
    alg: "L' U' L U",
    about:
      "The Sexy move mirrored onto the left side, done with your left hand.",
  },
  {
    id: "sledgehammer",
    name: "Sledgehammer",
    alg: "R' F R F'",
    about:
      "Used to pair up and insert pieces, and inside many OLL algorithms.",
  },
  {
    id: "hedgeslammer",
    name: "Hedgeslammer",
    alg: "F R' F' R",
    about:
      "The Sledgehammer backwards. Doing it right after R' F R F' puts the cube back.",
  },
  {
    id: "insert",
    name: "Insert (R U R')",
    alg: "R U R'",
    about:
      "Drops a pair from the top layer into the front-right slot. The basic F2L insert.",
  },
  {
    id: "insert-prime",
    name: "Insert (R U' R')",
    alg: "R U' R'",
    about:
      "The same insert with the top turning the other way, for when the pair sits differently.",
  },
  {
    id: "wide-sexy",
    name: "Wide Sexy",
    alg: "r U R' U'",
    about:
      "The Sexy move with a wide r at the start. It appears in lots of OLL algorithms.",
  },
  {
    id: "f-sexy",
    name: "F Sexy F'",
    alg: "F R U R' U' F'",
    about:
      "The Sexy move wrapped in F and F'. Beginners use it to make the cross on the top layer.",
  },
  {
    id: "sune",
    name: "Sune",
    alg: "R U R' U R U2 R'",
    about:
      "Twists three of the top corners. One of the most useful last-layer algorithms.",
  },
  {
    id: "anti-sune",
    name: "Anti-Sune",
    alg: "R U2 R' U' R U' R'",
    about:
      "The Sune backwards. It twists the three top corners the other way.",
  },
];

/** Splits "R U R' U'" into ["R", "U", "R'", "U'"]. */
export function algMoves(alg: string): string[] {
  return alg.trim().split(/\s+/).filter(Boolean);
}
