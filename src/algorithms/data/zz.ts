export interface ZZEoRule {
  position: string;
  goodCondition: string;
  badCondition: string;
}

export interface ZZEoExample {
  id: string;
  title: string;
  badEdges: string[];
  setup: string;
  moves: string;
  explanation: string;
  invariant: string;
}

export interface ZZF2LCase {
  id: string;
  name: string;
  slot: "FR" | "FL" | "BR" | "BL";
  group: string;
  setup: string;
  alg: string;
  explanation: string;
  pieces: string;
}

export interface ZZLastLayerCase {
  id: string;
  name: string;
  group: "Sune" | "Anti-Sune" | "H" | "Pi" | "U" | "T" | "L";
  alg: string;
  setup: string;
  recognition: string;
}

export const ZZ_EO_RULES: ZZEoRule[] = [
  {
    position: "U / D Layers (Top & Bottom)",
    goodCondition: "On U or D, look for the edge’s white/yellow sticker, or its green/blue sticker if it has neither white nor yellow.",
    badCondition: "That reference sticker is on a side face instead of U or D.",
  },
  {
    position: "E Slice (Middle Layer: FL, FR, BL, BR)",
    goodCondition: "On F or B, look for the edge’s white/yellow sticker, or its green/blue sticker if it has neither white nor yellow.",
    badCondition: "That reference sticker is on L or R instead of F or B.",
  },
];

export const ZZ_EOCROSS_EXAMPLES: ZZEoExample[] = [
  {
    id: "zz-eo-4bad-front",
    title: "4 Bad Edges · Front Face Flip",
    badEdges: ["UF", "DF", "FR", "FL"],
    setup: "F'",
    moves: "F",
    explanation: "Executing a single 90° F face turn flips all 4 edges on that face simultaneously, transforming 4 bad edges into good edges.",
    invariant: "F or B turns flip 4 edges; <R, U, L, D> turns preserve orientation.",
  },
  {
    id: "zz-eo-4bad-setup",
    title: "4 Bad Edges · Setup into F",
    badEdges: ["UF", "UR", "DR", "FL"],
    setup: "F R' U' F'",
    moves: "F U R F'",
    explanation: "The first F turn changes which four edges are bad. U and R bring them onto the front face, then F' orients all four.",
    invariant: "R and U turns safely reposition bad edges without changing their state.",
  },
  {
    id: "zz-eo-6bad",
    title: "6 Bad Edges · Coordinated F & B Flips",
    badEdges: ["UB", "DF", "DB", "FR", "FL", "BR"],
    setup: "F U2 B",
    moves: "B' U2 F'",
    explanation: "B' turns three bad back edges good and one good edge bad, leaving four. U2 lines those four up on the front; F' orients them.",
    invariant: "All 12 edges become good; no cube rotations required.",
  },
  {
    id: "zz-eo-cross-insert",
    title: "EOCross · Bottom Cross Alignment",
    badEdges: [],
    setup: "D2 R2 D2",
    moves: "D2 R2 D2",
    explanation: "Once all 12 edges are oriented, place the 4 white cross edges (DF, DB, DL, DR) onto the bottom face using only R, L, U, and D turns.",
    invariant: "White cross is solved and all remaining 8 edges remain 100% oriented.",
  },
];

export const ZZ_F2L_CASES: ZZF2LCase[] = [
  {
    id: "zz-f2l-fr-basic",
    name: "FR Pair · Basic Insertion",
    slot: "FR",
    group: "Basic Insertions",
    setup: "R U' R'",
    alg: "R U R'",
    explanation: "Separated corner and edge in U layer. Directly paired and inserted into the front-right slot with only R and U turns.",
    pieces: "DFR corner + FR edge",
  },
  {
    id: "zz-f2l-fl-basic",
    name: "FL Pair · Left Mirror",
    slot: "FL",
    group: "Basic Insertions",
    setup: "L' U' L U",
    alg: "U' L' U L",
    explanation: "Left-hand mirror insertion for the front-left slot using strictly L and U moves. Zero cube rotations required.",
    pieces: "DFL corner + FL edge",
  },
  {
    id: "zz-f2l-br-basic",
    name: "BR Pair · Back Right Insertion",
    slot: "BR",
    group: "Back Slots",
    setup: "R' U' R U",
    alg: "U' R' U R",
    explanation: "Direct rotationless insertion into the back-right slot. Leaves front slots and left block untouched.",
    pieces: "DBR corner + BR edge",
  },
  {
    id: "zz-f2l-bl-basic",
    name: "BL Pair · Back Left Insertion",
    slot: "BL",
    group: "Back Slots",
    setup: "L U L' U'",
    alg: "U L U' L'",
    explanation: "Direct rotationless insertion into the back-left slot using L and U turns.",
    pieces: "DBL corner + BL edge",
  },
  {
    id: "zz-f2l-fr-connected",
    name: "FR Pair · Connected Pair",
    slot: "FR",
    group: "Connected Pairs",
    setup: "R U R'",
    alg: "R U' R'",
    explanation: "Pair already formed in the top layer. Aligned and inserted into the front-right slot.",
    pieces: "DFR corner + FR edge",
  },
  {
    id: "zz-f2l-fr-corner-in-slot",
    name: "FR Pair · Corner in Slot",
    slot: "FR",
    group: "Slot Extraction",
    setup: "R U' R' U R U' R'",
    alg: "R U R' U' R U R'",
    explanation: "Corner trapped in slot. Extracted with an R turn, paired with edge in U, and inserted cleanly.",
    pieces: "DFR corner + FR edge",
  },
  {
    id: "zz-f2l-fr-edge-in-slot",
    name: "FR Pair · Edge in Slot",
    slot: "FR",
    group: "Slot Extraction",
    setup: "R U R' U2 R U R' U",
    alg: "U' R U' R' U2 R U' R'",
    explanation: "Edge trapped in FR slot. Lifted, paired with UFR corner on top, and dropped into place.",
    pieces: "DFR corner + FR edge",
  },
  {
    id: "zz-f2l-fr-white-up",
    name: "FR Pair · White Facing Up",
    slot: "FR",
    group: "White on Top",
    setup: "R U' R' U R U2' R'",
    alg: "R U2 R' U' R U R'",
    explanation: "Corner white sticker points up. Reoriented and paired using R U2 R' without rotating the cube.",
    pieces: "DFR corner + FR edge",
  },
  {
    id: "zz-f2l-fl-white-up",
    name: "FL Pair · Left White Facing Up",
    slot: "FL",
    group: "White on Top",
    setup: "L' U L U' L' U2' L",
    alg: "L' U2 L U L' U' L",
    explanation: "Left-hand rotationless pair building when corner white faces up.",
    pieces: "DFL corner + FL edge",
  },
  {
    id: "zz-f2l-br-separated",
    name: "BR Pair · Separated Pair",
    slot: "BR",
    group: "Back Slots",
    setup: "R' U R U R' U' R",
    alg: "R' U R U' R' U' R",
    explanation: "Solves the back-right pair without disturbing front blocks or cube orientation.",
    pieces: "DBR corner + BR edge",
  },
  {
    id: "zz-f2l-bl-separated",
    name: "BL Pair · Separated Pair",
    slot: "BL",
    group: "Back Slots",
    setup: "L U' L' U' L U L'",
    alg: "L U' L' U L U L'",
    explanation: "Solves the back-left pair using exclusively L and U turns.",
    pieces: "DBL corner + BL edge",
  },
  {
    id: "zz-f2l-blockbuilding",
    name: "Right Block · 1×2×2 Block Extension",
    slot: "FR",
    group: "Blockbuilding",
    setup: "R U R' U2' R U' R'",
    alg: "R U R' U2 R U' R'",
    explanation: "Forms a 1×2 block on the right and joins it directly with the solved bottom cross edge.",
    pieces: "Right 1×2 block",
  },
];

export const ZZ_OCLL_CASES: ZZLastLayerCase[] = [
  {
    id: "zz-ocll-sune",
    name: "OCLL 1 · Sune",
    group: "Sune",
    alg: "R U R' U R U2 R'",
    setup: "R U2' R' U' R U' R'",
    recognition: "1 corner oriented on U; UFR’s yellow sticker faces front. Cross already formed.",
  },
  {
    id: "zz-ocll-antisune",
    name: "OCLL 2 · Anti-Sune",
    group: "Anti-Sune",
    alg: "R' U' R U' R' U2 R",
    setup: "R' U2' R U R' U R",
    recognition: "1 corner oriented on U; UBR corner points back. Cross already formed.",
  },
  {
    id: "zz-ocll-h",
    name: "OCLL 3 · H (Double Headlights)",
    group: "H",
    alg: "R U2 R' U' R U R' U' R U' R'",
    setup: "R U R' U R U' R' U R U2' R'",
    recognition: "0 corners oriented; headlights facing Front and Back.",
  },
  {
    id: "zz-ocll-pi",
    name: "OCLL 4 · Pi (Bruno)",
    group: "Pi",
    alg: "R U2 R2 U' R2 U' R2 U2 R",
    setup: "R' U2' R2' U R2' U R2' U2' R'",
    recognition: "0 corners oriented; 1 set of headlights on left, opposite twists on right.",
  },
  {
    id: "zz-ocll-u",
    name: "OCLL 5 · U (Headlights)",
    group: "U",
    alg: "R2 D R' U2 R D' R' U2 R'",
    setup: "R U2' R D R' U2' R D' R2'",
    recognition: "2 adjacent corners oriented; other two form headlights facing front.",
  },
  {
    id: "zz-ocll-t",
    name: "OCLL 6 · T (Chameleon)",
    group: "T",
    alg: "r U R' U' r' F R F'",
    setup: "F R' F' r U R U' r'",
    recognition: "2 adjacent corners oriented; other two face opposite directions.",
  },
  {
    id: "zz-ocll-l",
    name: "OCLL 7 · L (Bowtie)",
    group: "L",
    alg: "F' r U R' U' r' F R",
    setup: "R' F' r U R U' r' F",
    recognition: "2 diagonally opposite corners oriented; remaining two twist outward.",
  },
];

export const ZZ_METHOD_GUIDE = {
  title: "ZZ Method · Edge Orientation & Blockbuilding",
  overview:
    "The ZZ method introduces Edge Orientation (EO) during inspection and the very first step. By orienting all 12 edges upfront, the entire remainder of the solve (F2L and Last Layer) becomes 100% rotationless, solved using only <R, U, L> moves.",
  rules: [
    "Edge Count: The number of bad edges is always even (0, 2, 4, 6, 8, 10, or 12).",
    "Flipping Mechanism: An F or B face turn changes the orientation of all 4 edges on that face.",
    "Rotationless F2L: Once EO is complete, no cube rotations (y/y') are ever required. All pairs can be inserted with R, U, and L.",
    "Guaranteed LL Cross: Since all edges are oriented, OLL is reduced from 57 cases to just 7 OCLL cases (always having a cross).",
  ],
  eoExamples: ZZ_EOCROSS_EXAMPLES,
};

export const ZZ_WALKTHROUGH = {
  scramble: "R2' U R U R' U' R' U' R' U R' R U2' R' U' R U' R' R U R' U2' R U' R' U' R U R' L' U' L U2' L' U L U' L' U L D2' R2' D2' F U' R F",
  steps: [
    {
      title: "Step 1: EOCross",
      target: "Orient all 12 edges and complete the white cross",
      moves: "F' R' U F' D2 R2 D2",
      explanation: "Flips all bad edges into good edges and positions DF, DB, DL, DR on the bottom face.",
    },
    {
      title: "Step 2: Left F2L Block",
      target: "Finish the left F2L pairs using only <L, U> (here the back-left pair is already solved)",
      moves: "L' U' L U L' U' L U2 L' U L",
      explanation: "Builds the left 1×2×3 block completely rotationless with left and top turns.",
    },
    {
      title: "Step 3: Right F2L Block",
      target: "Finish the right F2L pairs using only <R, U> (here the back-right pair is already solved)",
      moves: "R U' R' U R U R' U2 R U' R'",
      explanation: "Finishes the first two layers using right and top turns without any cube rotations.",
    },
    {
      title: "Step 4: OCLL (Orient LL Corners)",
      target: "Orient the 4 top corners (LL edges already oriented!)",
      moves: "R U R' U R U2 R'",
      explanation: "With the yellow cross already formed, standard Sune finishes top face orientation.",
    },
    {
      title: "Step 5: PLL (Permute Last Layer)",
      target: "Permute the top layer to solve the cube",
      moves: "R U' R U R U R U' R' U' R2",
      explanation: "Executes standard U-perm to permute the remaining edges. Solved!",
    },
  ],
};
