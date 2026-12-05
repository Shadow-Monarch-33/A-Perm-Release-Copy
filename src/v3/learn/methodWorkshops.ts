import { Alg } from "cubing/alg";
import type { StagePresetId } from "../cube/stagePresets";
import { CFCE_WORKSHOP, HEISE_WORKSHOP, MEHTA_WORKSHOP, WATERMAN_WORKSHOP, YRURU_WORKSHOP, ZB_WORKSHOP } from "./advancedMethodWorkshops";

export interface StageExample {
  id: string;
  title: string;
  detail: string;
  alg?: string;
  setup?: string;
  preset?: StagePresetId;
}

export interface MethodStageEntry {
  id: string;
  label: string;
  title: string;
  description: string;
  preset: StagePresetId;
  defaultExampleId?: string;
  collectionLinks?: { id: string; label: string }[];
  notes?: string[];
  examples?: StageExample[];
}

// Each replay starts one operation before a real stage checkpoint. Neither the
// starting position nor the checkpoint needs to be a fully solved cube.
function replay(
  id: string,
  title: string,
  detail: string,
  alg: string,
  checkpoint = "",
): StageExample {
  return {
    id,
    title,
    detail,
    alg,
    setup: [checkpoint, new Alg(alg).invert().toString()].filter(Boolean).join(" "),
  };
}

const ORIENTED_LEFT_BLOCK = "R U R' U2 R U R'";
const SUNE = "R U R' U R U2 R'";
const EDGE_CYCLE = "M2 U M U2 M' U M2";
const SWAP_CORNERS = "R U R' U' R' F R2 U' R' U' R U R' F'";
const TWIST_CORNERS = "R U R' U R U' R' U R U2 R'";
const BELT_MIXED = "R2 U R2 D";
const BELT_SEPARATED = "U D'";

function stage(data: Omit<MethodStageEntry, "defaultExampleId">): MethodStageEntry {
  return { ...data, defaultExampleId: data.examples?.[0]?.id };
}

// The original seven-step Petrus path: https://lar5.com/cube/
const PETRUS_DRILLS: readonly MethodStageEntry[] = [
  stage({
    id: "222",
    label: "1. 2×2×2",
    title: "Build a 2×2×2 corner block",
    description: "Start with one corner and the three edges around it, all aligned to their centers. This lesson uses down–front–left.",
    preset: "petrus-222",
    notes: ["Build a corner–edge pair first. Join it to the other two edges instead of solving a full cross.", "Work around any corner in a real solve. The fixed colors here are just a viewing convention."],
    examples: [
      replay("petrus-close-corner", "Close the first block", "Watch the front-left corner and edge return to the target block. The back of the block is still unfinished.", "L' U L", "R U B R2 U' B'"),
    ],
  }),
  stage({
    id: "223",
    label: "2. 2×2×3",
    title: "Extend the block front to back",
    description: "Add the back-left corner and two surrounding edges. The resulting down-left block leaves U and R free.",
    preset: "petrus-left-223",
    notes: ["Preserve the completed front-left corner block as you build its back-left neighbor.", "Check both corners and all five edges before starting edge orientation."],
    examples: [
      replay("petrus-back-extension", "Add the back pair", "Use the back half-turns to bring pieces through the top and return the back-left extension, keeping the front corner block intact.", "B2 U' B2", ORIENTED_LEFT_BLOCK),
    ],
  }),
  stage({
    id: "eo",
    label: "3. Edge orientation",
    title: "Orient the seven edges outside the block",
    description: "Use the two free faces to inspect an edge. If you can put it between its own centers with U and R but it lands flipped, it is a bad edge.",
    preset: "petrus-left-eo",
    notes: ["A valid cube has 0, 2, 4 or 6 bad edges here. Correct them in pairs and restore the block when the sequence ends.", "After this step, U and R turns preserve the orientation. The edges do not all have to be in their own slots yet."],
    examples: [
      replay("petrus-orient-two", "Fix two bad edges", "Compare the flipped upper edges before and after. The down-left block is restored and the right side is still unfinished.", "F R U R' U' F'", ORIENTED_LEFT_BLOCK),
    ],
  }),
  stage({
    id: "f2l",
    label: "4. Two layers",
    title: "Finish two layers with U and R",
    description: "Extend the completed block into two layers without undoing edge orientation. This example route leaves U for last.",
    preset: "zz-f2l",
    notes: ["A practical order is a right-side corner with its two edges, followed by the last pair.", "The general F2L library is useful for pair recognition. Its individual algorithms are not all U/R-only Petrus solutions."],
    collectionLinks: [{ id: "f2l", label: "Browse general F2L pairs" }],
    examples: [
      replay("petrus-last-pair", "Insert the last pair with U and R", "The pair fills the last opening. The last-layer corners still need work.", "R U R'", SUNE),
    ],
  }),
  stage({
    id: "cp",
    label: "5. Place corners",
    title: "Position the last-layer corners",
    description: "Match each corner's three colors with the three surrounding centers. A corner in the right slot can still be twisted.",
    preset: "2look-cp",
    notes: ["An initial U adjustment can reveal which corners are already next to their home centers.", "The edges may move here. The point is to place the corners, not to finish the whole layer."],
    examples: [
      replay("petrus-place-corners", "Exchange two upper corners", "After the exchange, all upper corners occupy their home slots even though their top stickers are not all facing U.", SWAP_CORNERS, TWIST_CORNERS),
    ],
  }),
  stage({
    id: "co",
    label: "6. Twist corners",
    title: "Orient the last-layer corners",
    description: "Turn the upper stickers toward the top, keeping all four corners in their own slots when you finish.",
    preset: "zz-ocll",
    examples: [
      replay("petrus-twist-corners", "Orient corners without changing their slots", "The corners are already positioned in this case. The sequence orients them and leaves an upper edge cycle for the last step.", TWIST_CORNERS, EDGE_CYCLE),
    ],
  }),
  stage({
    id: "ep",
    label: "7. Place edges",
    title: "Cycle the final edges",
    description: "With all four corners solved and every edge oriented, only the positions of the four upper edges can be wrong.",
    preset: "cfop-pll",
    collectionLinks: [{ id: "2look-pll", label: "Browse 2-look PLL edge cases" }],
    examples: [
      replay("petrus-edge-cycle", "Finish a three-edge cycle", "One upper edge stays fixed while the other three go home. The corners do not move.", EDGE_CYCLE),
    ],
  }),
];

// One separation-first Belt teaching route; for the historical discussion and
// cross-cap fixes see https://www.speedsolving.com/threads/belt-method.26875/
const BELT_DRILLS: readonly MethodStageEntry[] = [
  stage({
    id: "belt",
    label: "1. Equator",
    title: "Build the middle-layer belt",
    description: "Place all four E-slice edges between their matching side centers. The top and bottom layers are intentionally left unsolved.",
    preset: "belt-equator",
    notes: ["A middle-layer edge contains neither the top nor the bottom center color.", "Check every side center for a match, not just the four edges being physically in the middle."],
    examples: [
      replay("belt-align-middle", "Re-seat two belt edges", "The front half-turn restores both front belt edges. Pieces on the top and bottom may still be mixed between caps.", "F2", BELT_MIXED),
    ],
  }),
  stage({
    id: "separate",
    label: "2. Separate caps",
    title: "Sort the top and bottom pieces",
    description: "Send every edge and corner to its own outer layer. Ignore orientation and exact slots until each cap contains its own pieces.",
    preset: "belt-caps",
    notes: ["On each cubie, find the sticker matching one of the two outer centers. That color identifies its home layer, wherever the sticker is facing.", "Restore the E-slice if a move temporarily disturbs it."],
    examples: [
      replay("belt-separate-edges", "Exchange the last misplaced pair of edges", "The two misplaced edges are at UF and DF. This exchange restores their layer membership without solving their exact positions.", "M' U2 M", BELT_SEPARATED),
      replay("belt-separate-corners", "Exchange a top and bottom corner", "With the misplaced corners on the front-right, repeat the same trigger three times. Inspect layer membership before worrying about twist.", "R U R' U' R U R' U' R U R' U'", BELT_SEPARATED),
    ],
  }),
  stage({
    id: "orient",
    label: "3. Orient both caps",
    title: "Orient the top and bottom layers",
    description: "With the caps sorted, orient their stickers toward their own centers. Hold each cap on top for ordinary OLL patterns.",
    preset: "belt-caps",
    notes: ["A single cap can have an odd count of flipped edges or an unmatched corner twist. Its other cap balances it; treat those cases across both layers before forcing standard OLL.", "Maintain layer membership and check the belt again after a correction."],
    collectionLinks: [{ id: "2look-oll", label: "Browse ordinary 2-look OLL" }],
    examples: [
      replay("belt-regular-oll", "Orient a normal top-cap corner case", "The opposite cap and the belt stay intact at the end; neither cap needs to be permuted yet.", SUNE, BELT_SEPARATED),
      replay("belt-cross-cap-eo", "Fix one flipped edge on each cap", "This is a cross-cap orientation case, not an impossible single-layer OLL. Compare the cap stickers before and after.", "U M U M U2 F2 M' U M' U' F2", BELT_SEPARATED),
      replay("belt-cross-cap-co", "Balance a corner twist across caps", "This setup demonstrates one orientation pattern. Check both caps afterward rather than applying the sequence blindly to any twisted corner.", "R U2 R U R' U R U2 R2", BELT_SEPARATED),
    ],
  }),
  stage({
    id: "permute",
    label: "4. Permute both caps",
    title: "Finish the two permutations",
    description: "Once both caps face correctly, finish each with a permutation appropriate to its current case.",
    preset: "cfop-pll",
    notes: ["If one cap presents an impossible standalone PLL, inspect the other cap. A matching parity mismatch on the other side is possible while the whole cube remains legal."],
    collectionLinks: [{ id: "pll", label: "Browse standard PLL" }],
    examples: [
      replay("belt-cross-cap-ep", "Repair a swap on both sides", "The move sequence changes both caps but leaves the belt and sticker orientation intact, allowing ordinary PLL afterward.", "M2 U2 M2", BELT_SEPARATED),
      replay("belt-standard-ep", "Finish a normal edge cycle", "This is an ordinary one-cap PLL with the opposite cap already solved.", EDGE_CYCLE),
    ],
  }),
];

type WalkthroughStep = readonly [stage: string, alg: string, detail: string];

function withWorkedSolve(
  method: string,
  stages: readonly MethodStageEntry[],
  moves: readonly WalkthroughStep[],
  scramble = new Alg(moves.map((entry) => entry[1]).join(" ")).invert().toString(),
): readonly MethodStageEntry[] {
  let setup = scramble;
  const examplesByStage = new Map<string, StageExample[]>();
  for (let i = 0; i < moves.length; i++) {
    const [stageId, alg, detail] = moves[i];
    const key = `${method}-worked-${i + 1}`;
    const list = examplesByStage.get(stageId) ?? [];
    list.push({ id: key, title: `Worked solve · Part ${i + 1}`, detail, alg, setup });
    examplesByStage.set(stageId, list);
    setup += ` ${alg}`;
  }
  return stages.map((entry) => {
    const worked = examplesByStage.get(entry.id) ?? [];
    return {
      ...entry,
      defaultExampleId: worked[0]?.id ?? entry.defaultExampleId,
      examples: [...worked, ...(entry.examples ?? [])],
    };
  });
}

export const PETRUS_WORKSHOP = withWorkedSolve("petrus", PETRUS_DRILLS, [
  ["222", "F'", "Close the down-front-left block without solving a cross."],
  ["223", "B'", "Extend the block toward the back. U and R are now the free faces."],
  ["eo", "F R F'", "Correct the two bad edges, then restore the completed block."],
  ["f2l", "R2 U R U' R2", "Finish the two layers using only the free faces."],
  ["cp", "R U' L' U R' U' L U", "Move every top corner into its own slot; the twists are not solved yet."],
  ["co", "R U R' U R U2 R' U2", "Orient the top corners. The final U2 realigns the corners with the centers."],
  ["ep", "R U' R U R U R U' R' U' R2", "Bring the last three edges home."],
], "R2 U R U R' U' R' U' R' U R' U2 R U2 R' U' R U' R' U' L' U R U' L U R U R' U' R2 F R' F' B F");

export const BELT_WORKSHOP = withWorkedSolve("belt", BELT_DRILLS, [
  ["belt", "F2", "Restore the two front belt edges, leaving the caps mixed."],
  ["separate", "M' U2 M", "Exchange the pair of unsorted cap edges."],
  ["separate", "R U R' U' R U R' U' R U R' U'", "Move the remaining corners into their proper caps."],
  ["orient", "U M U M U2 F2 M' U M' U' F2", "Resolve the edge orientation case spanning both caps."],
  ["orient", "R U2 R U R' U R U2 R2", "Resolve the remaining corner orientation case."],
  ["permute", "M2 U2 M2", "Correct the permutation mismatch between caps."],
  ["permute", EDGE_CYCLE, "Cycle the last upper edges to finish."],
]);

// Ralph Laurence I. Roque’s Lau / PseudoFOP. Primary guide:
// https://anyflip.com/zdxdo/zzuv/basic/ and https://www.speedsolving.com/threads/thoughts-on-lau-method.96384/
const LAU_TEACHING_SCRAMBLE =
  "R2 U R U R' U' R' U' R' U' R' U' R U' R' F R' F' U R2 D2 R U R' L U L' F";

const LAU_TEACHING_MOVES = [
  "F'", "L U' L'", "R U' R'", "D2", "R'", "R' U' R", "R' F R F'",
  "R U R' U R U2 R'", "R U' R U R U R U' R' U' R2",
] as const;

function lauReplay(
  index: number,
  id: string,
  title: string,
  detail: string,
  preset?: StagePresetId,
): StageExample {
  return {
    id, title, detail, preset,
    setup: [LAU_TEACHING_SCRAMBLE, ...LAU_TEACHING_MOVES.slice(0, index)].join(" "),
    alg: LAU_TEACHING_MOVES[index],
  };
}

export const LAU_WORKSHOP: readonly MethodStageEntry[] = [
  stage({
    id: "ib-1",
    label: "1. Inverted base",
    title: "Build the inverted base minus one",
    description: "Place three D-color cross edges with their D stickers facing down, but their side colors opposite their own centers. The fourth edge remains open.",
    preset: "lau-inverted-base",
    notes: ["Think of a D2-offset cross with one open position, not a normal solved cross with a piece missing.", "Inverted Base-1 is not full-cube edge orientation."],
    examples: [
      lauReplay(0, "lau-reversed-cross", "Build the third inverted edge", "Start the worked solve. Three D edges end up opposite their own side centers, with one cross position left open."),
    ],
  }),
  stage({
    id: "if2l",
    label: "2. Inverted F2L",
    title: "Stage the pair pieces, then align with D2",
    description: "Put the two equator edges on one side and their matching D corners on the opposite side. D2 brings them together into a real 2×2×3 block.",
    preset: "lau-inverted-pairs",
    notes: ["Your corners are deliberately staged opposite the corresponding edges until the alignment turn.", "The open cross position remains available on the other side of the finished block."],
    examples: [
      lauReplay(1, "lau-stage-equator-edges", "Set the two equator edges", "Place the two matching equator edges along the left side, before aligning their corners."),
      lauReplay(2, "lau-stage-opposite-corners", "Stage their corners on the other side", "Prepare the two D corners opposite the edges they will join."),
      lauReplay(3, "lau-align-inverted-block", "Bring the inverted pieces together", "D2 brings the prepared corners into the stationary equator edges to form the block. The right cross edge is still open."),
    ],
  }),
  stage({
    id: "f2l-proper",
    label: "3. F2L proper",
    title: "Restore the cross and finish the ordinary pairs",
    description: "Fill the open D-cross position without losing the finished block. Add the next normal pair and leave a last slot if your finish uses it.",
    preset: "cfop-f2l",
    notes: ["For a VH or ZB finish, reserve the last slot so it can help with last-layer edge orientation.", "For the creator’s introductory route, you can use normal F2L and then OLL/PLL instead."],
    collectionLinks: [{ id: "f2l", label: "Browse normal F2L pairs" }],
    examples: [
      lauReplay(4, "lau-close-cross", "Close the remaining cross position", "The down-left block is already built. Insert the right cross edge without breaking that block."),
      lauReplay(5, "lau-back-right-pair", "Add the back-right pair", "Solve the back-right slot. The front-right slot stays open, with its pair staged for the finish."),
    ],
  }),
  stage({
    id: "ll",
    label: "4. Finish",
    title: "Choose a last-slot and last-layer finish",
    description: "The creator documents VHLS → COLL → EPLL, with ZBLS → ZBLL as an advanced alternative. Normal OLL/PLL is an introductory option.",
    preset: "cfop-pll",
    notes: ["VHLS addresses the last slot and edge orientation. COLL handles upper corners, and EPLL finishes the remaining upper edges.", "This workshop demonstrates shared finishing cases. It is not a full VHLS, LXS or ZBLL algorithm library."],
    collectionLinks: [
      { id: "coll", label: "Browse COLL" },
      { id: "2look-pll", label: "Browse EPLL in 2-look PLL" },
      { id: "2look-oll", label: "Introductory 2-look OLL" },
      { id: "pll", label: "Introductory PLL" },
    ],
    examples: [
      lauReplay(6, "lau-vhls-finish", "Insert the pair and orient the top edges", "This is one VHLS example: the front-right pair goes in and all last-layer edges finish oriented.", "zz-f2l"),
      lauReplay(7, "lau-coll-finish", "Solve the last-layer corners", "The upper edges are already oriented. This case solves the corners while retaining edge orientation.", "coll"),
      lauReplay(8, "lau-epll-finish", "Cycle the last three edges", "The corners are solved. Cycle the three remaining edges to complete the same worked solve."),
    ],
  }),
];

import { COLUMNS_WORKSHOP, CORNERS_WORKSHOP } from "./familyMethodWorkshops";

export const METHOD_WORKSHOPS: Readonly<Partial<Record<string, readonly MethodStageEntry[]>>> = {
  petrus: PETRUS_WORKSHOP,
  belt: BELT_WORKSHOP,
  lau: LAU_WORKSHOP,
  mehta: MEHTA_WORKSHOP,
  zb: ZB_WORKSHOP,
  waterman: WATERMAN_WORKSHOP,
  cfce: CFCE_WORKSHOP,
  heise: HEISE_WORKSHOP,
  yruru: YRURU_WORKSHOP,
  columns: COLUMNS_WORKSHOP,
  corners: CORNERS_WORKSHOP,
};
