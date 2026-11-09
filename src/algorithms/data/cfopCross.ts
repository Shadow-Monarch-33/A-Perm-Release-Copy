export interface CrossExample {
  id: string;
  name: string;
  situation: string;
  setup: string;
  solution: string;
  moves: string[];
  explanation: string;
}

export const CFOP_CROSS_GUIDE = {
  title: "CFOP Stage 1 · White Cross",
  overview:
    "The foundation of the CFOP method. Your objective is to intuitively build the white cross directly on the bottom (D face), ensuring that each of the four white edges simultaneously matches its corresponding lateral center (Green on Front, Red on Right, Blue on Back, and Orange on Left).",
  rules: [
    "Locate all 4 white cross edges during 15-second inspection: Never start solving without planning at least 3, and ideally all 4, cross edges.",
    "Solve directly on the bottom (D layer): Solving white on the bottom eliminates awkward cube rotations and keeps the top layer open for immediate F2L lookahead.",
    "Relative edge ordering: Memorize the fixed lateral color scheme (clockwise around White: Green → Red → Blue → Orange). Edges can be inserted relative to one another first, then aligned to centers with a final D turn.",
    "Preserve already solved edges: When inserting an edge with an F or R turn, always restore any previously placed cross edges that were temporarily displaced.",
    "Efficiency benchmark: Any random scramble's cross can be solved in 8 moves or fewer, with the master speedcubing average being 5 to 6 moves.",
  ],
  examples: [
    {
      id: "cross-relative-align",
      name: "Relative Placement & Center Alignment",
      situation: "Cross edges are in the middle and top layers. Rather than matching each center before insertion, place edges in their correct relative order and align all centers with a D turn.",
      setup: "D' F R",
      solution: "R' F' D",
      moves: ["R'", "F'", "D"],
      explanation: "R' and F' seat the Right and Front cross edges relative to each other in 2 moves, then D aligns the entire cross with the four side centers at once.",
    },
    {
      id: "cross-flipped-preservation",
      name: "Flipped Edge Insertion with Cross Preservation",
      situation: "Three cross edges are already solved on the bottom. The front cross edge is in the top layer with its white sticker facing outward (a 'bad' flipped edge).",
      setup: "R' F' R U",
      solution: "U' R' F R",
      moves: ["U'", "R'", "F", "R"],
      explanation: "U' repositions the edge to the right. R' temporarily clears the right cross slot, F inserts the edge with white facing down, and R restores the right cross edge intact.",
    },
    {
      id: "cross-adjacent-swap",
      name: "Adjacent Edge Correction (Cycle Swap)",
      situation: "Two adjacent cross edges (Front White-Green and Right White-Red) are swapped in their slots, while the left and back cross edges are already aligned.",
      setup: "R2 D' R2 D R2",
      solution: "R2 D' R2 D R2",
      moves: ["R2", "D'", "R2", "D", "R2"],
      explanation: "R2 lifts the front-right edge into the U layer, D' shifts the bottom cross by 90°, and successive R2 and D turns re-seat both edges in their matching positions.",
    },
    {
      id: "cross-opposite-swap",
      name: "Opposite Edge Transposition via M-Slice",
      situation: "Front (White-Green) and Back (White-Blue) cross edges are placed on opposite sides from their centers, while Left and Right edges are already correctly solved.",
      setup: "M2 U2 M2",
      solution: "M2 U2 M2",
      moves: ["M2", "U2", "M2"],
      explanation: "Uses M-slice turns through the center corridor to swap opposite cross edges in 3 moves without disturbing the solved left and right cross edges.",
    },
    {
      id: "cross-inspection-construction",
      name: "Full 4-Edge Construction from Inspection",
      situation: "A realistic full scramble where all 4 cross edges are scattered. Solve the entire white cross on the bottom in 6 fluid, inspection-planned moves.",
      setup: "D L2 D2 F R D'",
      solution: "D R' F' D2 L2 D'",
      moves: ["D", "R'", "F'", "D2", "L2", "D'"],
      explanation: "Chains 4 edge insertions into an optimal 6-move sequence on the bottom face without pausing or rotating the cube.",
    },
  ] as CrossExample[],
};

export const CFOP_WALKTHROUGH = {
  scramble:
    "F R U' R' U R U R2' F' R U R U' R' R U2' R' U' R U' R' F U R U' R' F' R U R' U' R' U R U' L U' L' U L' U L U' B2' D' F2' R2' D",
  steps: [
    {
      title: "Step 1: White Cross",
      target: "Build cross on bottom (D) with matching centers",
      moves: "D' R2 F2 D B2",
      explanation: "Directly solves and aligns the 4 white cross edges with their respective lateral centers.",
    },
    {
      title: "Step 2: F2L Pair 1 (FL)",
      target: "Pair and insert White-Green-Orange into Front-Left slot",
      moves: "U L' U' L",
      explanation: "Pairs the DFL corner with FL edge and inserts the pair into the front-left slot.",
    },
    {
      title: "Step 3: F2L Pair 2 (BL)",
      target: "Pair and insert White-Blue-Orange into Back-Left slot",
      moves: "U' L U L'",
      explanation: "Forms the back-left pair and seats it without disturbing the front-left slot.",
    },
    {
      title: "Step 4: F2L Pair 3 (BR)",
      target: "Pair and insert White-Blue-Red into Back-Right slot",
      moves: "U R' U' R",
      explanation: "Pairs and inserts into the back-right slot, leaving only the front-right slot open.",
    },
    {
      title: "Step 5: F2L Pair 4 (FR)",
      target: "Pair and insert White-Green-Red into Front-Right slot (F2L complete)",
      moves: "U R U' R'",
      explanation: "Completes the first two layers by inserting the final front-right pair.",
    },
    {
      title: "Step 6: OLL (Orient Last Layer)",
      target: "Orient all yellow pieces to form complete yellow top face",
      moves: "F R U R' U' F' R U R' U R U2 R'",
      explanation: "Applies 2-look OLL (Fruruf edge orientation + Sune corner orientation) to turn the top face yellow.",
    },
    {
      title: "Step 7: PLL (Permute Last Layer)",
      target: "Permute last layer pieces to finish the solve",
      moves: "R U R' U' R' F R2 U' R' U' R U R' F'",
      explanation: "Executes standard T-Perm to swap the remaining corners and edges into solved alignment. Solved!",
    },
  ],
};
