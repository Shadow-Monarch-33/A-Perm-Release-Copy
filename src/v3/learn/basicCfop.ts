import { CFOP_CROSS_GUIDE } from "../../algorithms/data/cfopCross";
import { roleCase, twoLookStages } from "../../algorithms/twoLook";
import type { StagePresetId } from "../cube/stagePresets";

interface Exercise {
  id: string;
  title: string;
  detail: string;
  setup: string;
  alg: string;
}

interface Lesson {
  id: string;
  label: string;
  title: string;
  preset: StagePresetId;
  description: string;
  steps: { name: string; instruction: string; exercises: Exercise[] }[];
}

function cross(id: string, title: string, detail: string): Exercise {
  const { setup, solution } = CFOP_CROSS_GUIDE.examples.find(item => item.id === id)!;
  return { id, title, detail, setup, alg: solution };
}

const cues: Record<string, string> = {
  "oll-2": "None of the four edges shows yellow on top. Watch the dot become an angle before the cross appears. A small f turns both front layers.",
  "oll-45": "Turn the top until the two yellow edges run left to right through the center.",
  "oll-44": "Put the two yellow edges at the front and right. A small f turns both front layers together.",
  "oll-21": "No corner shows yellow on top. Both the left and right faces have a pair of yellow corners.",
  "oll-22": "No corner shows yellow on top. Put the only pair of yellow side stickers together on the left.",
  "oll-23": "Two yellow corners face up at the back. The other two yellow stickers face you.",
  "oll-24": "Both right corners face up. The two yellow stickers on the left point in opposite directions. A small r turns both right layers.",
  "oll-25": "The front-right and back-left corners face up. Check for yellow at the front-left on the front face. A small r turns both right layers.",
  "oll-26": "Only the back-left corner faces up. Look for yellow on the left end of the front row.",
  "oll-27": "Only the front-left corner faces up. Look for yellow on the right end of the front row.",
  "pll-t": "One side has matching corner stickers, called headlights. Hold that pair on the left, even if the edge between them differs.",
  "pll-y": "Check all four sides. With no matching pair of corner stickers, swap diagonally opposite corners.",
  "pll-ua": "Hold the complete side at the back. The front edge belongs on the right.",
  "pll-ub": "Hold the complete side at the back. The front edge belongs on the left.",
  "pll-h": "No side is complete. Each edge belongs opposite its current position.",
  "pll-z": "No side is complete. The front edge belongs on the left and the right edge belongs at the back.",
};

const instructions = {
  eo: "Read only the four yellow edges. If they already form a cross, go straight to corners.",
  co: "Keep the yellow cross intact. Match the yellow corners on top and along the sides. A solid yellow face means you’re ready for PLL.",
  cp: "Ignore the edges. Compare the two top corners on each side. If they match on all four sides, move on to edges.",
  ep: "Turn the top to align the corners with their centers. Rotate the whole cube to match the example. M turns the middle slice like the left face. Finish with a top turn if needed.",
};

function looks(family: "oll" | "pll") {
  return twoLookStages.filter(stage => stage.familyId === family).map((stage, index) => ({
    name: `Look ${index + 1} · ${stage.name}`,
    instruction: instructions[stage.id],
    exercises: stage.roles.map(role => {
      const { setup, notation } = roleCase(role).variants[0];
      return { id: role.caseId, title: role.name, detail: cues[role.caseId], setup, alg: notation };
    }),
  }));
}

export const basicStages: Lesson[] = [
  {
    id: "cross", label: "1. Cross", title: "Build the cross underneath", preset: "cfop-cross",
    description: "Start with the cross you already know. Hold white down and green in front. Find a white edge, follow its other color to the matching center, then bring white down.",
    steps: [{
      name: "Bottom cross",
      instruction: "Check all four sides. Each white edge should extend its side center by one sticker. Keep white down for the next stage.",
      exercises: [
        cross("cross-relative-align", "Align the cross", "Place the two loose edges in order. Before the last turn, look underneath. The white cross is complete, but the side colors still need to shift together."),
        cross("cross-flipped-preservation", "Rescue a flipped edge", "Track the loose white edge. Move the right edge out of the way, bring white down at the front, then return the right edge."),
      ],
    }],
  },
  {
    id: "f2l", label: "2. Intuitive F2L", title: "Solve two pieces together", preset: "cfop-f2l",
    description: "Find the white, green and red corner and the green and red edge. Their slot is between the green and red centers. Join them on top and slide them in together.",
    steps: [{
      name: "Front-right slot",
      instruction: "Try to predict where the pair will land. Repeat for the other three slots, checking that the cross and earlier pairs come back each time.",
      exercises: [
        { id: "pair", title: "Insert a joined pair", setup: "R U R' U'", alg: "U R U' R'",
          detail: "The two green stickers touch on top. Move the pair aside, open the right slot, bring the pair back over it and close the slot." },
        { id: "split", title: "Join opposite colors", setup: "R U' R'", alg: "R U R'",
          detail: "Red faces up on the corner and green on the edge. Lift the right side to bring them together, turn the pair over its slot, then lower it." },
        { id: "match", title: "Join matching colors", setup: "R U R' U2 R U' R' U", alg: "U' R U R' U2 R U' R'",
          detail: "Both green stickers face up, but they’re apart. Move the corner to the back, hide it on the right and move the edge beside its return spot. Bring the corner back and look for the joined pair." },
      ],
    }],
  },
  {
    id: "oll", label: "3. 2-Look OLL", title: "Turn yellow up", preset: "cfop-oll",
    description: "Make a yellow cross, then turn the corners yellow. The side colors can wait. Turn the top to match the example before starting the moves.",
    steps: looks("oll"),
  },
  {
    id: "pll", label: "4. 2-Look PLL", title: "Move the pieces into place", preset: "cfop-pll",
    description: "Keep yellow on top. Put the corners in order first, then move the edges between them to finish the cube.",
    steps: looks("pll"),
  },
];
