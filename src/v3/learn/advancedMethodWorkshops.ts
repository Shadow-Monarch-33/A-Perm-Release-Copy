import type { MethodStageEntry } from "./methodWorkshops";

type VerifiedStep = Omit<MethodStageEntry, "defaultExampleId" | "examples"> & {
  moves: string;
  checkpoint: string;
};

// Cumulative setup preserves one continuous physical cube between every step.
export function verifiedWalkthrough(
  method: string,
  scramble: string,
  steps: readonly VerifiedStep[],
): readonly MethodStageEntry[] {
  let setup = scramble;
  return steps.map(({ moves, checkpoint, ...stage }, index) => {
    const example = {
      id: `${method}-worked-${index + 1}`,
      title: `Worked solve · Part ${index + 1}`,
      detail: checkpoint,
      alg: moves,
      setup,
    };
    setup += ` ${moves}`;
    return { ...stage, defaultExampleId: example.id, examples: [example] };
  });
}

// ZBLS in this worked solve uses the same four turns listed in Hardwick's Case 1.
export const ZB_WORKSHOP = verifiedWalkthrough("zb", "R U2 R' U' R U' R2 F R F' R' U R L U' L2 U L D L' F2", [
  {
    "id": "f2l-minus",
    "label": "1. F2L minus one pair",
    "title": "Leave exactly one F2L slot open",
    "description": "Build the cross and solve three corner–edge pairs. Keep the final pair available for a last-slot algorithm.",
    "preset": "cfop-f2l",
    "moves": "F2 L D' L' U' L L U L' R' U' R",
    "checkpoint": "Build the cross, then solve FL, BL, and BR. The front-right slot stays open and two upper edges face up.",
    "collectionLinks": [
      {
        "id": "f2l",
        "label": "Browse standard F2L pairs"
      }
    ]
  },
  {
    "id": "zbls",
    "label": "2. ZBLS",
    "title": "Insert the final pair and orient the last-layer edges",
    "description": "Finish both lower layers while making all four U edge stickers face up. Last-layer corner orientation and piece positions may still be unsolved.",
    "preset": "zz-f2l",
    "moves": "F R' F' R",
    "checkpoint": "The FR pair is inserted and all four U edges face up. The top corners and edge positions still need work."
  },
  {
    "id": "zbll",
    "label": "3. ZBLL",
    "title": "Solve the last layer in one algorithm",
    "description": "With the four upper edges oriented, solve corner orientation and permutation and the remaining edge permutation together. COLL followed by EPLL is a different, two-look finish.",
    "preset": "solved",
    "moves": "R U R' U R U2 R'",
    "checkpoint": "This specific Sune-family case solves the whole last layer in one algorithm. It is not a universal ZBLL formula."
  }
]);

export const MEHTA_WORKSHOP = verifiedWalkthrough("mehta", "R2 U D' R2 B' D2 B R2 F2 R' F2 R' B2 R D2 R' B2 R2 U2", [
  {
    "id": "fb",
    "label": "1. First block",
    "title": "Build the flat Down–Left block",
    "description": "On D, solve DF, DL and DB plus the two corners between them. This block lies on the bottom, unlike the tall left-side block in Roux.",
    "preset": "mehta-fb",
    "moves": "L U' F2 D",
    "checkpoint": "The flat DL block is solved, with FL and BL already home in the belt."
  },
  {
    "id": "3qb",
    "label": "2. Three-quarter belt",
    "title": "Place three middle-layer edges",
    "description": "Keep the first block intact and solve three of the four equator edges. This worked example aligns the belt with the centers.",
    "preset": "mehta-belt",
    "moves": "B U' B'",
    "checkpoint": "BR joins the belt. FR is the only missing equator edge; two edges are still flipped."
  },
  {
    "id": "eole",
    "label": "3. EOLE",
    "title": "Insert the final belt edge and orient the remaining edges",
    "description": "Place the last E-slice edge and orient the four U edges and the remaining D edge at DR. Other Mehta routes can begin from an offset pseudo belt.",
    "preset": "mehta-eole",
    "moves": "F' U' F",
    "checkpoint": "FR goes home and all edges are oriented. UBL, DFR, and DBR are still twisted."
  },
  {
    "id": "6co",
    "label": "4. 6CO",
    "title": "Orient the six remaining corners",
    "description": "Restore the first block and belt as you twist all six unsolved corners. A corner can face the right way without being in the right slot.",
    "preset": "mehta-6co",
    "moves": "R' U R' U R U2 R",
    "checkpoint": "All corners are oriented. DFR and DBR are still in each other’s slots."
  },
  {
    "id": "6cp",
    "label": "5. 6CP",
    "title": "Permute the six oriented corners",
    "description": "Bring the remaining corners home while keeping their orientation. The edges can still be out of order.",
    "preset": "solved",
    "moves": "R' U R' U' R' F R2 U' R' U' R U R' F' R2",
    "checkpoint": "All corners are solved. Only the UF, UL, and DR edge cycle remains."
  },
  {
    "id": "l5ep",
    "label": "6. L5EP",
    "title": "Permute the last five edges",
    "description": "Finish the remaining U/DR edges without changing the solved corners and belt.",
    "preset": "solved",
    "moves": "R' U' R U R U R U' R' U'",
    "checkpoint": "The final edge cycle solves the cube."
  }
]);

export const WATERMAN_WORKSHOP = verifiedWalkthrough("waterman", "M2 U2 M2 U' M2 U' R U' M U R' U M U' R' U M' U' R' U M U' R2 D R2 D' R' D R' D' L' D L2 F", [
  {
    "id": "layer",
    "label": "1. Left layer",
    "title": "Solve the entire left layer",
    "description": "Match all four L corners and all four L edges to their side centers. This workshop uses Waterman’s full-left-layer route, not the route that defers LU.",
    "preset": "waterman-layer",
    "moves": "F' L2 D' L",
    "checkpoint": "The whole left layer matches its centers; the opposite corners are not yet solved."
  },
  {
    "id": "wcll",
    "label": "2. Opposite corners",
    "title": "Solve the four right-layer corners",
    "description": "Put all R corners in their correct positions and orientations, preserving the completed left layer. Both sets of corners are now solved.",
    "preset": "waterman-corners",
    "moves": "D R D' R D R2 D'",
    "checkpoint": "All eight corners are now solved. None of the four right-layer edges is solved yet."
  },
  {
    "id": "lu-r",
    "label": "3. Right edges",
    "title": "Place the first right-layer edges",
    "description": "Keep both sets of corners solved while putting at least two right edges in place. The remaining right-edge case is handled in the next step.",
    "preset": "solved",
    "moves": "R2 U M' U' R U M U' R",
    "checkpoint": "DR and BR are solved. The other two right edges are in R, with one still flipped."
  },
  {
    "id": "r-eo",
    "label": "4. Finish right edges / orient middle",
    "title": "Complete the right layer and orient the middle-ring edges",
    "description": "Place the remaining right edges while orienting the four M-slice edges. Their order in the middle ring may still be wrong.",
    "preset": "solved",
    "moves": "U M' U' R U' M' U R' U M2 U'",
    "checkpoint": "The right layer is solved and all middle edges are oriented. All four middle edges still need to change slots."
  },
  {
    "id": "m",
    "label": "5. Middle edges",
    "title": "Permute the middle-ring edges",
    "description": "Cycle the remaining middle-ring edges into position and align the centers to finish.",
    "preset": "solved",
    "moves": "U2 M2 U2 M2",
    "checkpoint": "The middle-ring cycle finishes the cube. This setup keeps the centers aligned at every checkpoint."
  }
]);

export const CFCE_WORKSHOP = verifiedWalkthrough(
  "cfce",
  "U' R2 F2 L2 D2 L2 D L2 R2 U F2 U2 L' B' D2 U B' F2 L' D' R",
  [
    {
      id: "cross",
      label: "1. Cross",
      title: "Build a center-matched cross",
      description: "Solve the four D-layer edges and match their side colors to the corresponding centers.",
      preset: "cfop-cross",
      moves: "F2 D L R' B",
      checkpoint: "All four cross edges match their centers. None of the F2L pairs is solved yet.",
    },
    {
      id: "f2l",
      label: "2. F2L",
      title: "Insert the four corner–edge pairs",
      description: "Complete the lower two layers as in CFOP. From here, CFCE handles the last-layer corners and edges separately.",
      preset: "cfop-f2l",
      moves: "L' U' L L U L' R' U' R R U R'",
      checkpoint: "The four three-turn insertions solve FL, BL, BR, then FR. Three upper corners are twisted and two upper edges are flipped.",
      collectionLinks: [{ id: "f2l", label: "Browse F2L pairs" }],
    },
    {
      id: "cll",
      label: "3. CLL",
      title: "Solve the last-layer corners",
      description: "Orient and permute the four upper corners without losing F2L. Last-layer edges can move or flip during this step.",
      preset: "2look-cp",
      moves: "R U R' U R U2 R'",
      checkpoint: "All eight corners are solved. Three upper edges still need to change slots, and two are flipped.",
    },
    {
      id: "ell",
      label: "4. ELL",
      title: "Orient and permute the last-layer edges",
      description: "Finish the four upper edges in one algorithm while restoring the solved corners and keeping F2L solved.",
      preset: "solved",
      moves: "M' U M U2 M' U M",
      checkpoint: "This ELL algorithm fixes the edge flip and cycle together. The whole cube is solved.",
    },
  ],
);

export const YRURU_WORKSHOP = verifiedWalkthrough(
  "yruru",
  "L2 U' F2 U2 R2 D L2 F2 U2 F2 U' F2 L U R2 U2 L2 R' B R' B'",
  [
    {
      id: "cp-line",
      label: "1. CP-line",
      title: "Build the bottom-left line and reduce corner permutation",
      description: "Solve DFL, DL, and DBL. Arrange the other corners so the rest of the solve can use r, u, R and U. They do not all have to sit in their final slots yet.",
      preset: "yruru-cp-line",
      moves: "F U' F'",
      checkpoint: "The bottom-left line is solved and corner permutation is reduced. FL and BL still need to join the block.",
      notes: ["Lowercase r and u mean wide turns: the outer face and the adjacent middle slice move together."],
    },
    {
      id: "peo",
      label: "2. pEO-extension",
      title: "Complete the left block and orient some edges",
      description: "Add FL and BL to form a 1×2×3 block. Set up DB so its edge is oriented, without needing to solve that slot yet. Use only r, u, R and U.",
      preset: "roux-first",
      moves: "r2 u' R2 r2 R u' U",
      checkpoint: "The left block is complete. The edge in DB is oriented but out of place. Only the edges in UB and DR are misoriented.",
    },
    {
      id: "eobf",
      label: "3. EO-BF",
      title: "Finish edge orientation and place DF and DB",
      description: "Use r, R and U to orient the remaining edges and place the two bottom edges. Together with the left block, this leaves only R and U turns for the rest of the solve.",
      preset: "petrus-left-eo",
      moves: "r' R U' R2 U' R' r R2",
      checkpoint: "All edges are oriented and both DF and DB are solved. The bottom-left 2×2×3 block stays intact.",
    },
    {
      id: "f2l",
      label: "4. F2L",
      title: "Complete the first two layers with R and U",
      description: "Keep the left block intact and finish the right-side block using only R and U. The last-layer edges remain oriented.",
      preset: "zz-f2l",
      moves: "R U R' U' R U' R' U2 R' U R",
      checkpoint: "Both lower layers are solved. The upper corners still need orientation, and three upper edges are out of place.",
    },
    {
      id: "ll",
      label: "5. 2GLL",
      title: "Finish the last layer with R and U",
      description: "Choose a two-generator last-layer algorithm for the remaining case. It orients the corners and places the edges, with any needed U-layer alignment.",
      preset: "solved",
      moves: "R U R' U R U2 R'",
      checkpoint: "Sune solves this particular case all the way. Other 2GLL cases need different algorithms.",
    },
  ],
);

export const HEISE_WORKSHOP = verifiedWalkthrough(
  "heise",
  "U R' D' R U' R' D R U' R U' R' U' F' R U R2 U R M U M' L U B2",
  [
    {
      id: "squares",
      label: "1. Four squares",
      title: "Build four squares without forcing them to line up",
      description: "Fit together four 1×2×2 squares that share a base color: three outer squares and one inner square. A square can be lined up later if it is easier to build at an angle now.",
      preset: "heise-squares",
      moves: "B2 U' L' M U' M' R' U' R R U' R'",
      checkpoint: "The four three-turn sequences build the back-left outer square, the inner square around DB, the back-right outer square, and the front-left outer square. The front square is still rotated.",
    },
    {
      id: "match-eo",
      label: "2. Match / orient",
      title: "Line up the squares and orient the free edges",
      description: "Turn any offset squares into alignment with their centers. Then orient the remaining edges, or combine both jobs when one move can do both.",
      preset: "heise-match",
      moves: "F",
      checkpoint: "One front turn aligns the rotated square and leaves every edge oriented. Five free edges are still out of place.",
    },
    {
      id: "edges-corners",
      label: "3. Edges + two corners",
      title: "Solve the five free edges and any two corners",
      description: "Place the free edges and solve two of the five remaining corners. You do not have to leave the last three corners in the same layer.",
      preset: "solved",
      moves: "U R U R' U",
      checkpoint: "All the edges and the two upper-left corners are solved. The only unsolved corner slots are UFR, UBR, and DFR.",
    },
    {
      id: "3corners",
      label: "4. Last three corners",
      title: "Finish with a corner commutator",
      description: "Use a commutator to fix the three corners without disturbing anything else. A different case might need in-place twists rather than a cycle.",
      preset: "solved",
      moves: "R' D' R U R' D R U'",
      checkpoint: "The sequence is A B A⁻¹ B⁻¹, with A = R′ D′ R and B = U. It cycles the three remaining corners and solves the cube.",
    },
  ],
);
