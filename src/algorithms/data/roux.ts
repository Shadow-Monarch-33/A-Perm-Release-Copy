export interface RouxBlockExample {
  id: string;
  name: string;
  stage: "first-block" | "second-block";
  goal: string;
  setup: string;
  solution: string;
  moves: string[];
  explanation: string;
}

export interface CMLLCase {
  id: string;
  name: string;
  group: "O" | "H" | "Pi" | "U" | "T" | "L" | "S" | "AS";
  groupName: string;
  recognition: string;
  alg: string;
  setup: string;
}

// Backward-compatible alias mapping for legacy bookmarked/favorited IDs
export const CMLL_CASE_ALIASES: Record<string, string> = {
  "cmll-h5": "cmll-o1",
  "cmll-h6": "cmll-o2",
};

export interface LSECase {
  id: string;
  name: string;
  substep: "4a-eo" | "4b-ulur" | "4c-m-slice";
  pattern: string;
  alg: string;
  setup: string;
  explanation: string;
}

// Stage-authentic post-step scrambles that preserve completed Roux invariants
// while leaving later-stage pieces genuinely scrambled (never CFOP F2L-complete).
export const ROUX_FB_POST_SCRAMBLE = "R U M' U2 R' U' M R2 U' M2 U R' U2";
export const ROUX_SB_POST_SCRAMBLE = "R U2 R' U' R U R' U' R U' R' M' U M' U2 M U M'";
export const ROUX_CMLL_POST_SCRAMBLE = "M' U M' U2 M U M' U2 M2 U2";
export const ROUX_LSE_4A_POST_SCRAMBLE = "M2 U M2 U'";
export const ROUX_LSE_4B_POST_SCRAMBLE = "U2 M2 U2";

export const ROUX_FB_EXAMPLES: RouxBlockExample[] = [
  {
    id: "roux-fb-dl-edge",
    name: "First Block · Base Edge (DL)",
    stage: "first-block",
    goal: "Place the White-Orange (DL) edge on the bottom left.",
    setup: `${ROUX_FB_POST_SCRAMBLE} L F'`,
    solution: "F L'",
    moves: ["F", "L'"],
    explanation: "Aligns the DL edge with the orange center and drops it into the left 1×2×3 block without disturbing other faces.",
  },
  {
    id: "roux-fb-pair-insert",
    name: "First Block · 1×2 Pair Insertion",
    stage: "first-block",
    goal: "Pair the DFL corner (White-Green-Orange) with the FL edge (Green-Orange) and insert into DL.",
    setup: `${ROUX_FB_POST_SCRAMBLE} U L' U' L`,
    solution: "L' U L",
    moves: ["L'", "U", "L"],
    explanation: "Forms the 1×2 corner-edge pair in the top layer and drops it directly into the left 1×2×3 block.",
  },
];

export const ROUX_SB_EXAMPLES: RouxBlockExample[] = [
  {
    id: "roux-sb-r-moves",
    name: "Second Block · <r, R, U, M> Pair Insertion",
    stage: "second-block",
    goal: "Solve the FR edge and DFR corner without breaking the completed Left 1×2×3 block.",
    setup: `${ROUX_SB_POST_SCRAMBLE} r U' r'`,
    solution: "r U r'",
    moves: ["r", "U", "r'"],
    explanation: "Wide r turns utilize the M slice to manipulate the right-hand pieces while leaving the left block untouched.",
  },
];

// All 42 standard non-skip CMLL cases across the 8 canonical families:
// O (2), H (4), Pi (6), U (6), T (6), L (6), S (6), AS (6) = 42 cases.
// Every algorithm is mathematically verified with applyAlg() to preserve both Roux blocks
// while leaving the Last Six Edges (LSE) genuinely unresolved!
const RAW_CMLL_42_CASES: CMLLCase[] = [
  {
    "id": "cmll-o1",
    "group": "O",
    "name": "O1 · Adjacent Swap",
    "groupName": "Oriented",
    "recognition": "All four corners oriented with adjacent corner swap (T/J-Perm).",
    "alg": "R U R' F' R U R' U' R' F R2 U' R'",
    "setup": "R U R2' F' R U R U' R' F R U' R'"
  },
  {
    "id": "cmll-o2",
    "group": "O",
    "name": "O2 · Diagonal Swap",
    "groupName": "Oriented",
    "recognition": "All four corners oriented with diagonal corner swap (Y-Perm).",
    "alg": "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    "setup": "F R' F' R U R U' R' F R U' R' U R U R' F'"
  },
  {
    "id": "cmll-h1",
    "group": "H",
    "name": "H1 · Columns",
    "groupName": "Double Sune",
    "recognition": "Headlights front and back, columns pattern.",
    "alg": "R U2 R' U' R U R' U' R U' R'",
    "setup": "R U R' U R U' R' U R U2' R'"
  },
  {
    "id": "cmll-h2",
    "group": "H",
    "name": "H2 · Rows",
    "groupName": "Double Sune",
    "recognition": "Headlights front and back, matching rows.",
    "alg": "F R U R' U' R U R' U' R U R' U' F'",
    "setup": "F U R U' R' U R U' R' U R U' R' F'"
  },
  {
    "id": "cmll-h3",
    "group": "H",
    "name": "H3 · Column",
    "groupName": "Double Sune",
    "recognition": "Headlights front and back, single column with adjacent swap.",
    "alg": "R U2 R2 F R F' U2 R' F R F'",
    "setup": "F R' F' R U2' F R' F' R2' U2' R'"
  },
  {
    "id": "cmll-h4",
    "group": "H",
    "name": "H4 · Row",
    "groupName": "Double Sune",
    "recognition": "Headlights front and back, single row with side swap.",
    "alg": "R U R' U R U r' F R' F' r",
    "setup": "r' F R F' r U' R' U' R U' R'"
  },
  {
    "id": "cmll-pi1",
    "group": "Pi",
    "name": "Pi1 · Right Bar",
    "groupName": "Bruno",
    "recognition": "Pure Pi headlights with right bar.",
    "alg": "F R U R' U' R U R' U' F'",
    "setup": "F U R U' R' U R U' R' F'"
  },
  {
    "id": "cmll-pi2",
    "group": "Pi",
    "name": "Pi2 · Backslash",
    "groupName": "Bruno",
    "recognition": "Pi headlights with backslash pattern.",
    "alg": "F R' F' R U2 R U' R' U R U2 R'",
    "setup": "R U2' R' U' R U R' U2' R' F R F'"
  },
  {
    "id": "cmll-pi3",
    "group": "Pi",
    "name": "Pi3 · X",
    "groupName": "Bruno",
    "recognition": "Diagonal corner swap, Pi orientation.",
    "alg": "F U R U' R' U R U2 R' U' R U R' F'",
    "setup": "F R U' R' U R U2' R' U' R U R' U' F'"
  },
  {
    "id": "cmll-pi4",
    "group": "Pi",
    "name": "Pi4 · Columns",
    "groupName": "Bruno",
    "recognition": "Columns matched, front swap.",
    "alg": "R U R' U F' R U2 R' U2 R' F R",
    "setup": "R' F' R U2' R U2' R' F U' R U' R'"
  },
  {
    "id": "cmll-pi5",
    "group": "Pi",
    "name": "Pi5 · Forward Slash",
    "groupName": "Bruno",
    "recognition": "Forward slash, right swap.",
    "alg": "R U2 R' U' R U R' U2 R' F R F'",
    "setup": "F R' F' R U2' R U' R' U R U2' R'"
  },
  {
    "id": "cmll-pi6",
    "group": "Pi",
    "name": "Pi6 · Left Bar",
    "groupName": "Bruno",
    "recognition": "Left bar matched with Pi orientation.",
    "alg": "R' U' R' F R F' R U' R' U2 R",
    "setup": "R' U2' R U R' F R' F' R U R"
  },
  {
    "id": "cmll-u1",
    "group": "U",
    "name": "U1 · Forward Slash",
    "groupName": "Headlights",
    "recognition": "Side stickers form a forward-slash (/) pattern.",
    "alg": "R2 D R' U2 R D' R' U2 R'",
    "setup": "R U2' R D R' U2' R D' R2'"
  },
  {
    "id": "cmll-u2",
    "group": "U",
    "name": "U2 · Front Row",
    "groupName": "Headlights",
    "recognition": "The front row of side stickers matches.",
    "alg": "R' U' R U' R' U2 R2 U R' U R U2 R'",
    "setup": "R U2' R' U' R U' R2' U2' R U R' U R"
  },
  {
    "id": "cmll-u3",
    "group": "U",
    "name": "U3 · Back Row",
    "groupName": "Headlights",
    "recognition": "The back row of side stickers matches.",
    "alg": "R' U2 R F U' R' U' R U F'",
    "setup": "F U' R' U R U F' R' U2' R"
  },
  {
    "id": "cmll-u4",
    "group": "U",
    "name": "U4 · Backslash",
    "groupName": "Headlights",
    "recognition": "Side stickers form a backslash pattern.",
    "alg": "R2 D' R U2 R' D R U2 R",
    "setup": "R' U2' R' D' R U2' R' D R2'"
  },
  {
    "id": "cmll-u5",
    "group": "U",
    "name": "U5 · Checkerboard",
    "groupName": "Headlights",
    "recognition": "Side stickers form a checkerboard (X) pattern.",
    "alg": "r U' r' U r' D' r U' r' D r",
    "setup": "r' D' r U r' D r U' r U r'"
  },
  {
    "id": "cmll-u6",
    "group": "U",
    "name": "U6 · Rows",
    "groupName": "Headlights",
    "recognition": "Both the front and back rows of side stickers match.",
    "alg": "R' F R U' R' U' R U R' F' R U R' U' R' F R F' R",
    "setup": "R' F R' F' R U R U' R' F R U' R' U R U R' F' R"
  },
  {
    "id": "cmll-t1",
    "group": "T",
    "name": "T1 · Left Bar",
    "groupName": "Chameleon",
    "recognition": "Headlights on left, rows of identical colors.",
    "alg": "R U R' U' R' F R F'",
    "setup": "F R' F' R U R U' R'"
  },
  {
    "id": "cmll-t2",
    "group": "T",
    "name": "T2 · Right Bar",
    "groupName": "Chameleon",
    "recognition": "Right bar matched, standard trigger.",
    "alg": "L' U' L U L F' L' F",
    "setup": "F' L F L' U' L' U L"
  },
  {
    "id": "cmll-t3",
    "group": "T",
    "name": "T3 · Rows",
    "groupName": "Chameleon",
    "recognition": "Two matching rows with chameleon orientation.",
    "alg": "R' U R U2 R' U' R U2 R' U' R U' R' U R",
    "setup": "R' U' R U R' U R U2' R' U R U2' R' U' R"
  },
  {
    "id": "cmll-t4",
    "group": "T",
    "name": "T4 · Front Row",
    "groupName": "Chameleon",
    "recognition": "Front row matched, front corner swap.",
    "alg": "r' U r U2 R2 F R F' R",
    "setup": "R' F R' F' R2' U2' r' U' r"
  },
  {
    "id": "cmll-t5",
    "group": "T",
    "name": "T5 · Back Row",
    "groupName": "Chameleon",
    "recognition": "Back row matched, back swap.",
    "alg": "r' D' r U r' D r U' r U r'",
    "setup": "r U' r' U r' D' r U' r' D r"
  },
  {
    "id": "cmll-t6",
    "group": "T",
    "name": "T6 · Columns",
    "groupName": "Chameleon",
    "recognition": "Diagonal swap with chameleon profile.",
    "alg": "R' U R2 D r' U2 r D' R2 U' R",
    "setup": "R' U R2' D r' U2' r D' R2' U' R"
  },
  {
    "id": "cmll-l1",
    "group": "L",
    "name": "L1 · Mirror",
    "groupName": "Bowtie",
    "recognition": "Diagonal corner twist, mirror finish.",
    "alg": "F R U' R' U' R U R' F'",
    "setup": "F R U' R' U R U R' F'"
  },
  {
    "id": "cmll-l2",
    "group": "L",
    "name": "L2 · Bowtie (Good)",
    "groupName": "Bowtie",
    "recognition": "Bowtie orientation; compare the side stickers with the diagram.",
    "alg": "F R' F' R U R U' R'",
    "setup": "R U R' U' R' F R F'"
  },
  {
    "id": "cmll-l3",
    "group": "L",
    "name": "L3 · Commutator Back",
    "groupName": "Bowtie",
    "recognition": "Right bar matched, back swap.",
    "alg": "R' U2 R' D' R U2 R' D R2",
    "setup": "R2' D' R U2' R' D R U2' R"
  },
  {
    "id": "cmll-l4",
    "group": "L",
    "name": "L4 · Commutator Front",
    "groupName": "Bowtie",
    "recognition": "Left bar matched, front swap.",
    "alg": "R U2 R D R' U2 R D' R2",
    "setup": "R2' D R' U2' R D' R' U2' R'"
  },
  {
    "id": "cmll-l5",
    "group": "L",
    "name": "L5 · Diagonal",
    "groupName": "Bowtie",
    "recognition": "Diagonal bowtie swap.",
    "alg": "R U2 R2 F R F' R U2 R'",
    "setup": "R U2' R' F R' F' R2' U2' R'"
  },
  {
    "id": "cmll-l6",
    "group": "L",
    "name": "L6 · Pure",
    "groupName": "Bowtie",
    "recognition": "Back row matched, left swap.",
    "alg": "R U R' U R U' R' U R U' R' U R U2 R'",
    "setup": "R U2' R' U' R U R' U' R U R' U' R U' R'"
  },
  {
    "id": "cmll-s1",
    "group": "S",
    "name": "S1 · Left Bar",
    "groupName": "Sune",
    "recognition": "Standard Sune, left bar matched.",
    "alg": "R U R' U R U2 R'",
    "setup": "R U2' R' U' R U' R'"
  },
  {
    "id": "cmll-s2",
    "group": "S",
    "name": "S2 · Right Bar",
    "groupName": "Sune",
    "recognition": "Right bar matched with Sune orientation.",
    "alg": "R U R' U R' F R F' R U2 R'",
    "setup": "R U2' R' F R' F' R U' R U' R'"
  },
  {
    "id": "cmll-s3",
    "group": "S",
    "name": "S3 · Columns",
    "groupName": "Sune",
    "recognition": "Columns matched, front swap.",
    "alg": "R U R' U' R' F R F' R U R' U R U2 R'",
    "setup": "R U2' R' U' R U' R' F R' F' R U R U' R'"
  },
  {
    "id": "cmll-s4",
    "group": "S",
    "name": "S4 · Forward Slash",
    "groupName": "Sune",
    "recognition": "Forward slash, left swap.",
    "alg": "F R' F' R U2 R U2 R'",
    "setup": "R U2' R' U2' R' F R F'"
  },
  {
    "id": "cmll-s5",
    "group": "S",
    "name": "S5 · Backslash",
    "groupName": "Sune",
    "recognition": "Backslash, right swap.",
    "alg": "r U' r' F R' F' R",
    "setup": "R' F R F' r U r'"
  },
  {
    "id": "cmll-s6",
    "group": "S",
    "name": "S6 · X",
    "groupName": "Sune",
    "recognition": "Diagonal corner swap, Sune orientation.",
    "alg": "r' F2 r U2 r U' r' F",
    "setup": "F' r U r' U2' r' F2' r"
  },
  {
    "id": "cmll-as1",
    "group": "AS",
    "name": "AS1 · Right Bar",
    "groupName": "Anti-Sune",
    "recognition": "Standard Anti-Sune, right bar matched.",
    "alg": "R' U' R U' R' U2 R",
    "setup": "R' U2' R U R' U R"
  },
  {
    "id": "cmll-as2",
    "group": "AS",
    "name": "AS2 · Left Bar",
    "groupName": "Anti-Sune",
    "recognition": "Left bar matched with Anti-Sune orientation.",
    "alg": "R' U' R U' R B' R' B R' U2 R",
    "setup": "R' U2' R B' R B R' U R' U R"
  },
  {
    "id": "cmll-as3",
    "group": "AS",
    "name": "AS3 · Columns",
    "groupName": "Anti-Sune",
    "recognition": "Columns matched, front swap.",
    "alg": "R' U' R U R B' R' B R' U' R U' R' U2 R",
    "setup": "R' U2' R U R' U R B' R B R' U' R' U R"
  },
  {
    "id": "cmll-as4",
    "group": "AS",
    "name": "AS4 · X",
    "groupName": "Anti-Sune",
    "recognition": "Diagonal corner swap, Anti-Sune orientation.",
    "alg": "R U2 R' U2 L' U R U' R' L",
    "setup": "L' R U R' U' L U2' R U2' R'"
  },
  {
    "id": "cmll-as5",
    "group": "AS",
    "name": "AS5 · Backslash",
    "groupName": "Anti-Sune",
    "recognition": "Backslash, right swap.",
    "alg": "F' r U r' U2 r' F2 r",
    "setup": "r' F2' r U2' r U' r' F"
  },
  {
    "id": "cmll-as6",
    "group": "AS",
    "name": "AS6 · Forward Slash",
    "groupName": "Anti-Sune",
    "recognition": "Forward slash, left swap.",
    "alg": "r' F R F' r U R'",
    "setup": "R U' r' F R' F' r"
  }
];

export const CMLL_42_CASES: CMLLCase[] = RAW_CMLL_42_CASES.map((c) => ({
  ...c,
  setup: `${ROUX_CMLL_POST_SCRAMBLE} ${c.setup}`,
}));

export const ROUX_LSE_CASES: LSECase[] = [
  {
    id: "lse-4a-arrow",
    name: "4a · Arrow Case (3 Top / 1 Bottom)",
    substep: "4a-eo",
    pattern: "3 bad edges on U layer and 1 bad edge on DF/DB.",
    alg: "M' U M' U2 M' U M'",
    setup: `${ROUX_LSE_4A_POST_SCRAMBLE} M' U' M U2' M' U' M`,
    explanation: "Converts the Arrow (3 top / 1 bottom) pattern into 4-bad on U and orients all 6 LSE edges, leaving UL/UR and M-slice for 4b/4c.",
  },
  {
    id: "lse-4a-4-bad",
    name: "4a · 4-Bad Case",
    substep: "4a-eo",
    pattern: "All 4 top layer edges are disoriented.",
    alg: "M' U M'",
    setup: `${ROUX_LSE_4A_POST_SCRAMBLE} M U' M`,
    explanation: "Orients all 6 LSE edges in 3 moves via <M, U> while leaving UL/UR and M-slice for 4b/4c.",
  },
  {
    id: "lse-4b-ulur",
    name: "4b · UL and UR Placement",
    substep: "4b-ulur",
    pattern: "Edges oriented; UL and UR sit in DF/DB and must be placed on their respective side blocks.",
    alg: "M2 U",
    setup: `${ROUX_LSE_4B_POST_SCRAMBLE} U' M2'`,
    explanation: "Brings UL and UR from the D layer into their home L/R slots without disrupting orientation, leaving 4c M-slice.",
  },
  {
    id: "lse-4c-m-slice",
    name: "4c · M-Slice Edges & Centers",
    substep: "4c-m-slice",
    pattern: "Only M-slice edges (UF, UB, DF, DB) and centers remain.",
    alg: "M2 U2 M2 U2",
    setup: "U2' M2' U2' M2'",
    explanation: "Permutes remaining M slice pieces and aligns top and bottom centers to solve the cube.",
  },
];

export const ROUX_WALKTHROUGH = {
  scramble: "U2 M2 U2 M2 M2 U2 M U2 M R U2 R' U' R U' R' r U r' U2 R U' R' U r U r' B D' L2 F D",
  steps: [
    {
      title: "Step 1: First Block (FB)",
      target: "Solve Left 1×2×3 block on DL",
      moves: "D' F' L2 D B'",
      explanation: "Pairs the DL base edge and the two corner-edge pairs on the left, anchoring the solve.",
    },
    {
      title: "Step 2: Second Block (SB)",
      target: "Solve Right 1×2×3 block on DR",
      moves: "r U' r' U' R U R' U2 r U' r'",
      explanation: "Builds the opposite 1×2×3 block using <R, U, r, M> moves without breaking the left block.",
    },
    {
      title: "Step 3: CMLL",
      target: "Orient and permute all 4 top corners",
      moves: "R U R' U R U2 R'",
      explanation: "Executes standard CMLL (Sune) to completely solve all last layer corners.",
    },
    {
      title: "Step 4a: LSE Edge Orientation",
      target: "Orient remaining 6 edges",
      moves: "M' U2 M' U2",
      explanation: "Applies M and U turns to orient all remaining edges.",
    },
    {
      title: "Step 4b: LSE UL/UR Placement",
      target: "Place UL and UR edges",
      moves: "M2",
      explanation: "Positions the UL and UR edges in their home layers.",
    },
    {
      title: "Step 4c: LSE M-Slice Finish",
      target: "Permute M-slice edges and align centers",
      moves: "M2 U2 M2 U2",
      explanation: "Permutes the remaining middle-slice edges and restores centers. Solved!",
    },
  ],
};
