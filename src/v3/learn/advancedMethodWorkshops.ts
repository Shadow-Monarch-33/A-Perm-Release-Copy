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
