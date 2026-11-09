import type { EventId } from "./events";

export interface WcaScrambleAuditInfo {
  eventId: EventId;
  name: string;
  wcaRegulation: string;
  scrambleType: "random-state" | "random-moves";
  minSolutionLength?: number;
  moveCount?: number;
  notation: string;
  specification: string;
  clientGenerator: string;
  officialGenerator: string;
  complianceNotes: string;
}

export const WCA_SCRAMBLE_AUDIT: Record<EventId, WcaScrambleAuditInfo> = {
  "333": {
    eventId: "333",
    name: "3×3×3 Cube",
    wcaRegulation: "Regulation 4b1 / Article 4",
    scrambleType: "random-state",
    minSolutionLength: 2,
    notation: "U, D, L, R, F, B with optional ' or 2 modifiers",
    specification: "Uniformly distributed random state solved via two-phase Kociemba algorithm. Practice scrambles filter trivially short solutions.",
    clientGenerator: "cubing.js · randomScrambleForEvent('333')",
    officialGenerator: "TNoodle-WCA · 3x3x3 solver",
    complianceNotes: "Matches WCA standard notation and state distribution. Client-side scrambles are for practice and training; official WCA rounds require TNoodle generated sheets with tournament seeds.",
  },
  "222": {
    eventId: "222",
    name: "2×2×2 Cube",
    wcaRegulation: "Regulation 4b2 / Article 4",
    scrambleType: "random-state",
    minSolutionLength: 4,
    notation: "U, R, F with optional ' or 2 modifiers (fixed orientation)",
    specification: "Random state with optimal solver. WCA regulations require minimum solution length of at least 4 moves to avoid trivial cases.",
    clientGenerator: "cubing.js · randomScrambleForEvent('222')",
    officialGenerator: "TNoodle-WCA · 2x2x2 solver",
    complianceNotes: "Generated using optimal random-state solver with 3-generator (U, R, F) notation conforming to WCA Article 4.",
  },
  "444": {
    eventId: "444",
    name: "4×4×4 Cube",
    wcaRegulation: "Regulation 4b1 / Article 4",
    scrambleType: "random-state",
    notation: "Outer turns (U, D, L, R, F, B) and wide turns (Rw, Fw, Uw)",
    specification: "Random state scramble generated via reduction or multi-phase solver, followed by wide turns conforming to WCA 4x4x4 scrambler specification.",
    clientGenerator: "cubing.js · randomScrambleForEvent('444')",
    officialGenerator: "TNoodle-WCA · 4x4x4 solver",
    complianceNotes: "Uses standard WCA wide-turn notation (Rw, Fw, Uw) rather than legacy lowercase notation.",
  },
  "555": {
    eventId: "555",
    name: "5×5×5 Cube",
    wcaRegulation: "Regulation 4b3 / Article 4",
    scrambleType: "random-moves",
    moveCount: 60,
    notation: "Outer turns (U, D, L, R, F, B) and wide turns (Rw, Lw, Uw, Dw, Fw, Bw)",
    specification: "60 random moves with wide turns. No redundant consecutive face turns.",
    clientGenerator: "cubing.js · randomScrambleForEvent('555')",
    officialGenerator: "TNoodle-WCA · 5x5x5 random moves",
    complianceNotes: "Exact 60-move count conforming to WCA Regulation 4b3.",
  },
  "666": {
    eventId: "666",
    name: "6×6×6 Cube",
    wcaRegulation: "Regulation 4b3 / Article 4",
    scrambleType: "random-moves",
    moveCount: 80,
    notation: "Outer turns, 2-layer wide turns (2Rw, 2Uw, etc.) and 3-layer wide turns (3Rw, 3Uw, etc.)",
    specification: "80 random moves with multi-layer wide turns. Conforms to WCA multi-layer slice notation.",
    clientGenerator: "cubing.js · randomScrambleForEvent('666')",
    officialGenerator: "TNoodle-WCA · 6x6x6 random moves",
    complianceNotes: "Exact 80-move count with correct 2Rw/3Rw notation conforming to WCA Regulation 4b3.",
  },
  "777": {
    eventId: "777",
    name: "7×7×7 Cube",
    wcaRegulation: "Regulation 4b3 / Article 4",
    scrambleType: "random-moves",
    moveCount: 100,
    notation: "Outer turns, 2-layer wide turns (2Rw, etc.) and 3-layer wide turns (3Rw, etc.)",
    specification: "100 random moves with multi-layer wide turns.",
    clientGenerator: "cubing.js · randomScrambleForEvent('777')",
    officialGenerator: "TNoodle-WCA · 7x7x7 random moves",
    complianceNotes: "Exact 100-move count with correct wide-layer notation conforming to WCA Regulation 4b3.",
  },
  "pyram": {
    eventId: "pyram",
    name: "Pyraminx",
    wcaRegulation: "Regulation 4b2 / Article 4",
    scrambleType: "random-state",
    minSolutionLength: 6,
    notation: "Body turns (U, L, R, B) followed by lower-case tip turns (u, l, r, b)",
    specification: "Random state with minimum solution length >= 6 moves (including tip turns). Tips are appended at the end.",
    clientGenerator: "cubing.js · randomScrambleForEvent('pyram')",
    officialGenerator: "TNoodle-WCA · Pyraminx solver",
    complianceNotes: "Follows WCA body and tip notation. Solved tips are omitted; active tip turns appended to scramble end.",
  },
  "skewb": {
    eventId: "skewb",
    name: "Skewb",
    wcaRegulation: "Regulation 4b2 / Article 4",
    scrambleType: "random-state",
    minSolutionLength: 7,
    notation: "Corner turns: U, L, R, B",
    specification: "Random state with minimum solution length of at least 7 moves.",
    clientGenerator: "cubing.js · randomScrambleForEvent('skewb')",
    officialGenerator: "TNoodle-WCA · Skewb solver",
    complianceNotes: "Follows standard fixed-corner WCA notation (U, L, R, B).",
  },
  "minx": {
    eventId: "minx",
    name: "Megaminx",
    wcaRegulation: "Regulation 4b3 / Article 4",
    scrambleType: "random-moves",
    moveCount: 70,
    notation: "Pochmann notation: 7 lines of 10 moves (R++/--, D++/--) ending with U/U'",
    specification: "Standard Pochmann notation: 10 moves per line (5 pairs of R++/-- and D++/--), followed by a U or U' move, repeated for 7 lines (total 70 Pochmann operations).",
    clientGenerator: "cubing.js · randomScrambleForEvent('minx')",
    officialGenerator: "TNoodle-WCA · Megaminx Pochmann generator",
    complianceNotes: "Exact 7-line Pochmann formatting conforming to WCA Article 4.",
  },
  "sq1": {
    eventId: "sq1",
    name: "Square-1",
    wcaRegulation: "Regulation 4b2 / Article 4",
    scrambleType: "random-state",
    minSolutionLength: 11,
    notation: "Slash and integer tuples: /(x, y)/ where x, y ∈ [-5, 6]",
    specification: "Random state with minimum solution length >= 11 twists. Slash '/' denotes middle-slice twist; (x, y) denotes top and bottom layer turns in 30° increments.",
    clientGenerator: "cubing.js · randomScrambleForEvent('sq1')",
    officialGenerator: "TNoodle-WCA · Square-1 solver",
    complianceNotes: "Follows standard WCA Square-1 twist and slice notation.",
  },
  "clock": {
    eventId: "clock",
    name: "Rubik's Clock",
    wcaRegulation: "Regulation 4b4 / Article 4",
    scrambleType: "random-state",
    notation: "Pin notation: UR, DR, DL, UL, U, R, D, L, ALL, y2, and end pin states",
    specification: "Random state Clock scramble setting the 14 dial turns with +/- wheel increments, y2 puzzle turn, followed by pin positions (UR, DR, DL, UL).",
    clientGenerator: "cubing.js · randomScrambleForEvent('clock')",
    officialGenerator: "TNoodle-WCA · Clock scrambler",
    complianceNotes: "Full WCA Clock notation including front dials, y2 turn, back dials, and final pin states.",
  },
};

export function getWcaScrambleAudit(eventId: EventId): WcaScrambleAuditInfo {
  return WCA_SCRAMBLE_AUDIT[eventId] || WCA_SCRAMBLE_AUDIT["333"];
}
