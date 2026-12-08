import { verifiedWalkthrough } from "./advancedMethodWorkshops";

// Original fixed teaching scrambles; the sourced variants and variant-specific
// goals are linked from each method. Cubie checkpoints and replay frames are
// independently checked in v3-advanced-method-workshops.test.ts.
export const COLUMNS_WORKSHOP = verifiedWalkthrough("columns", "L' D2 L' D2 L2 B2 L2 B2 U2 B2 L' U2 F' L2 F U R2 B R' B'", [
  {
    "id": "columns",
    "label": "1. Four pairs",
    "title": "Build four pairs without a cross",
    "description": "Join each D corner to its matching middle edge. Unlike CFOP, the four D edges and center alignment are not prerequisites.",
    "preset": "columns-pairs",
    "moves": "L' U' L L U L' R' U' R R U R'",
    "checkpoint": "The four short insertions fill FL, BL, BR, then FR. Look under the back pair: the DB cross edge is still missing."
  },
  {
    "id": "corners",
    "label": "2. Corner orientation",
    "title": "Turn the four U corner stickers upward",
    "description": "Keep the pairs together. For this PCMS variant the top corners only need to face up; matching the side colors is not necessary yet.",
    "preset": "corners-8",
    "moves": "R U R' U R U2 R'",
    "checkpoint": "Sune twists the three remaining U corners without breaking a pair. Two oriented corners still trade places in the final PLL."
  },
  {
    "id": "centers-edges",
    "label": "3. Cross + EO",
    "title": "Complete both lower layers with U edges oriented",
    "description": "Line up the centers, bring the four D edges home and turn the U-edge stickers upward without undoing the oriented corners.",
    "preset": "solved",
    "moves": "M U M' U'",
    "checkpoint": "M moves the slice between L and R. Follow the missing DB edge through the four turns; all four upper edge stickers finish on U."
  },
  {
    "id": "ep",
    "label": "4. PLL",
    "title": "Match the last-layer side colors",
    "description": "A solid top is not a solved layer. Inspect the sides to find which upper corners and edges must trade places.",
    "preset": "cfop-pll",
    "moves": "R U R' U' R' F R2 U' R' U' R U R' F'",
    "checkpoint": "This T-perm exchanges two upper corners and two upper edges together. All six faces finish solved.",
    "collectionLinks": [
      {
        "id": "pll",
        "label": "Browse PLL cases"
      }
    ]
  }
]);

export const CORNERS_WORKSHOP = verifiedWalkthrough("corners", "B2 R2 D' B2 U L2 D2 U' L2 R2 B2 R2 F' L D B F' R2 U2 B2 F", [
  {
    "id": "first-corners",
    "label": "1. D corners",
    "title": "Solve the first four corners as a 2×2",
    "description": "Ignore the edges. Seat each D corner between its two side colors; a solid D color alone does not guarantee the order is right.",
    "preset": "corners-8",
    "moves": "R U R' L' U' L B U B' F' U2 F",
    "checkpoint": "Match all four lower corners to their home slots. The upper corners and the edges can still move."
  },
  {
    "id": "remaining-corners",
    "label": "2. U corners",
    "title": "Finish the corner-only cube",
    "description": "Look past the edges and compare the upper corners with the lower ones. Both the position and twist of each corner must be correct.",
    "preset": "corners-8",
    "moves": "R U R' U R U2 R'",
    "checkpoint": "This case needs one Sune to solve the four upper corners. Now every corner is home, but UF and DF still contain the wrong edges."
  },
  {
    "id": "edges",
    "label": "3. U/D positions",
    "title": "Put the upper and lower edges in their slots",
    "description": "Work with the middle row as a buffer. Match each edge's two colors to its slot, even if a sticker still faces the wrong way.",
    "preset": "solved",
    "moves": "F E F' E'",
    "checkpoint": "F opens the slice and E turns the horizontal middle row. UF and DF reach their slots; UF is in place but upside down."
  },
  {
    "id": "cap-orientation",
    "label": "4. U/D orientation",
    "title": "Flip the misplaced sticker, not the edge positions",
    "description": "An edge cannot flip alone. Move the flipped cap edge into the equator, flip two edges, then undo the setup.",
    "preset": "solved",
    "moves": "F R E' R E' R E' R E2 R E' R E' R E' R F'",
    "checkpoint": "The opening F and closing F′ wrap the two-edge flip. Afterward both caps are solved, but four equator edges still sit in the wrong slots."
  },
  {
    "id": "equator-permutation",
    "label": "5. Equator positions",
    "title": "Put the four middle edges in order",
    "description": "Read the side stickers against the centers. Place each equator edge in its slot before worrying about a flipped sticker.",
    "preset": "solved",
    "moves": "R2 E2 R2 E2",
    "checkpoint": "Two R2/E2 repetitions swap the front and back equator edges on both sides. Every edge is now in its own slot."
  },
  {
    "id": "equator-orientation",
    "label": "6. Equator flips",
    "title": "Flip the last pair without moving anything else",
    "description": "Follow the two right-side middle edges, FR and BR. The repeated turns restore the corners and both caps while flipping just that pair.",
    "preset": "solved",
    "moves": "R E' R E' R E' R E2 R E' R E' R E' R",
    "checkpoint": "FR and BR turn over in place to finish. E here is the horizontal middle slice, turned like D; Storer's guide calls this slice M. This is not modern M."
  }
]);
