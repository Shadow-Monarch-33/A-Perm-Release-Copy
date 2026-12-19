import { Alg } from "cubing/alg";
import type { StagePresetId } from "../cube/stagePresets";

const trigger = "R U R' U'";
const right = "U R U' R' U' F' U F";
const left = "U' L' U L U F U' F'";
const flip = "F R U R' U' F'";
const sune = "R U R' U R U2 R'";
const forward = "R U R'";
const backward = "R U' R'";

const petals = "F2 R2 B2 L2";
const twist = `(${trigger})2 D (${trigger})4 D'`;

function before(goal: string, moves: string) {
  return `${goal} ${new Alg(moves).invert().expand()}`.trim();
}

// Work backwards from the original walkthrough’s final hold. Step 6 flips
// yellow down, then brings the left face forward to start at front-right.
const solved = "x2 y'";

type Trigger = typeof forward | typeof backward;
type BottomTurn = "D" | "D'" | "D2";
type CornerAction = { cue: string } & (
  | { action: "Look"; move: Trigger | BottomTurn }
  | { action: "Match"; move: BottomTurn }
  | { action: "Insert"; move: Trigger }
);

function lift(move: Trigger, colors: string): CornerAction {
  return { action: "Look", move, cue: `Look at bottom front-right. The ${colors} corner doesn’t match its edges. Lift it out and watch where yellow goes.` };
}

function place(turn: BottomTurn, move: Trigger, front: string, right: string): CornerAction[] {
  const side = move === backward ? "left" : "right";
  const direction = { D: "to the right", "D'": "to the left", D2: "halfway around" }[turn];
  return [
    { action: "Match", move: turn, cue: `Yellow faces ${side} at top front-${side}. Match its other colors. Slide the bottom row ${direction} for ${front} in front and ${right} on the right.` },
    { action: "Insert", move, cue: `See ${front} in front and ${right} on the right? Insert between those edges. Reverse the last top turn so the top row goes ${move === backward ? "right" : "left"}.` },
  ];
}

function guidedExample(id: string, title: string, actions: CornerAction[]) {
  const alg = actions.map(step => step.move).join(" ");
  const item = example(solved, id, title, actions[0].cue, alg);
  let setup = item.setup;
  const phases = actions.map(step => {
    const phase = { ...step, setup };
    setup += " " + step.move;
    return phase;
  });
  return { ...item, phases };
}

export const cornerExamples = [
  guidedExample("reverse", "Green and orange", [
    lift(forward, "green and orange"),
    ...place("D", backward, "green", "orange"),
    ...place("D2", forward, "blue", "red"),
    ...place("D", backward, "orange", "blue"),
  ]),
  guidedExample("one", "Blue and red", [
    lift(forward, "blue and red"),
    ...place("D'", backward, "blue", "red"),
    ...place("D2", forward, "green", "orange"),
    ...place("D'", backward, "orange", "blue"),
  ]),
  guidedExample("none", "Two swapped pairs", [
    lift(forward, "red and green"),
    ...place("D2", backward, "red", "green"),
    ...place("D2", forward, "orange", "blue"),
    { action: "Look", move: "D", cue: "No yellow corner on top, but two corners still don’t match. Start the second pair. Slide blue and red from bottom front-left to front-right." },
    { action: "Look", move: backward, cue: "Lift the blue and red corner. Keep alternating across pairs. The last top turn went left, so this one goes right." },
    ...place("D2", forward, "blue", "red"),
    ...place("D2", backward, "green", "orange"),
    { action: "Match", move: "D'", cue: "Every corner matches its edges. Slide the bottom row left until the orange edge meets the orange center." },
  ]),
];

const finish = cornerExamples[0].alg;
const oriented = before(solved, finish);
const aligned = before(oriented, twist) + " y x2";
const yellowCross = before(aligned, sune + " U");
const layers = before(yellowCross, `(${flip})2`);
const whiteLayer = before(layers, right);
const whiteCross = before(whiteLayer, trigger);

function example(goal: string, id: string, title: string, detail: string, alg: string) {
  return { id, title, detail, alg, setup: before(goal, alg) };
}

export interface FirstSolveStage {
  id: string;
  label: string;
  title: string;
  description: string;
  notes: string[];
  check: string;
  goalSetup: string;
  preset: StagePresetId;
  examples: ReturnType<typeof example>[];
}

export const firstSolveStages: FirstSolveStage[] = [
  {
    id: "cross", label: "1. White cross", title: "Build a daisy, then a white cross",
    preset: "lbl-cross", goalSetup: whiteCross,
    description: "Hold yellow up and white down. Collect four white edges around the yellow center like petals. Ignore the corners.",
    notes: [
      "Centers tell you each face’s color. Edges have two stickers and corners have three. Gray pieces in a goal can be any color.",
      "Turn U to clear a space before lifting each petal. From the middle, turn the neighboring face a quarter turn to lift white. If white faces down, turn that side twice. If white faces out on the bottom, turn that side once to bring it to the middle.",
      "With all four petals up, turn U until one petal’s side color meets its center. Turn that face twice. Match and lower each remaining petal the same way.",
    ],
    check: "Look underneath for a white plus. Each white edge’s other sticker must match its side center.",
    examples: [
      example(whiteCross, "lift", "White faces front in the middle", "Find white between front and right. The space above the right center is clear. R lifts the last petal. Here all four side colors already match, so lower them in turn.", "R " + petals),
      example(whiteCross, "side", "White faces front on the top edge", "With the top-right edge space clear, use F R to lift white. F' lifts another white edge from front-right. Then lower the four matched petals.", "F R F' " + petals),
      example(whiteCross, "daisy", "The daisy needs lining up", "Watch the right petal. U brings it over the matching front center. In this example the other three line up too.", "U " + petals),
    ],
  },
  {
    id: "corners", label: "2. White corners", title: "Finish the white layer",
    preset: "solved", goalSetup: whiteLayer,
    description: "Keep white down. Find a white corner on top. Its other two colors tell you which centers it belongs between.",
    notes: [
      "Turn the whole cube so that gap is at bottom front-right. Turn U until the corner is directly above it.",
      "Repeat the four moves R U R' U' from the same hold. Finish each group before checking. Stop when white faces down in its slot, then find the next corner.",
    ],
    check: "The bottom is all white and each side’s bottom row matches its center.",
    examples: [
      example(whiteLayer, "right", "White faces right", "At top front-right, white is on the right face. One group puts it underneath.", trigger),
      example(whiteLayer, "up", "White faces up", "Keep the same front face for three complete groups.", `(${trigger})3`),
      example(whiteLayer, "front", "White faces front", "Use five complete groups. The corner comes back to the top along the way.", `(${trigger})5`),
      example(whiteLayer, "trapped", "A white corner is stuck below", "Hold the stuck corner at bottom front-right. One group lifts it out. Find its correct gap and line it up again. Here it belongs in the same gap and one more group seats it.", `(${trigger})2`),
    ],
  },
  {
    id: "middle", label: "3. Middle edges", title: "Fill the middle row",
    preset: "solved", goalSetup: layers,
    description: "Keep yellow up. Find a top edge with no yellow. Turn U to match its side sticker to a center, then face that center.",
    notes: ["Look at the sticker facing up. Does it match the center on your right or left? Use that side’s sequence, then find the next edge."],
    check: "The bottom two rows on every side match their centers and white is still complete.",
    examples: [
      example(layers, "right", "The edge goes right", "The top sticker matches the right center. U moves the edge away first. Finish the sequence to restore white.", right),
      example(layers, "left", "The edge goes left", "The top sticker matches the left center. Start with U' to move away from that side.", left),
      example(layers, "trapped", "An edge is flipped or stuck", "Put the bad slot at front-right. Use the right sequence to push the edge up. Match it again and choose its side. Here U2 lines up the flipped edge for another right insertion.", `${right} U2 ${right}`),
    ],
  },
  {
    id: "yellow-cross", label: "4. Yellow cross", title: "Make a yellow plus",
    preset: "2look-eo", goalSetup: yellowCross,
    description: "Look down at the yellow center. Count only yellow edges facing up. Leave side matches and corners for later.",
    notes: ["Use F R U R' U' F' once, then look again. Turn U to set up the next shape if needed. Skip this step if the plus is already there."],
    check: "All four yellow edge stickers face up and the first two layers are intact.",
    examples: [
      example(yellowCross, "dot", "Dot · no yellow edges up", "Start from any side. One round gives an L. Turn U2 to put its arms at the back and left, then do two more rounds.", `${flip} U2 (${flip})2`),
      example(yellowCross, "angle", "L · back and left", "Viewed from above, the yellow edges point to 12 and 9 o’clock. One round makes a horizontal line. Keep your hold for the second.", `(${flip})2`),
      example(yellowCross, "line", "Line · left to right", "Hold the yellow stripe horizontally across the top. One round makes the cross.", flip),
    ],
  },
  {
    id: "position-edges", label: "5. Align edges", title: "Match the yellow cross to the sides",
    preset: "solved", goalSetup: aligned,
    description: "Keep yellow up. Try all four top positions, one U at a time. Stop at four matches if possible. Otherwise choose a position with two.",
    notes: ["Compare each top edge’s side sticker with the center below. Turn the whole cube to hold the matching pair as shown. Ignore the corners."],
    check: "All four edges still show yellow on top and match their side centers. The lower layers are unchanged.",
    examples: [
      example(aligned, "adjacent", "Neighbors · back and right match", "Keep those matches at the back and right. Do the seven moves called Sune, then turn U once to line up all four.", sune + " U"),
      example(aligned + " y'", "opposite", "Opposites · front and back match", "Do Sune once. Front and right now match. Turn the whole cube so the old left face comes to the front (y'). The matches are now at the back and right. Do Sune again and finish with U.", `${sune} y' ${sune} U`),
    ],
  },
  {
    id: "yellow-face", label: "6. Twist corners", title: "Turn every yellow sticker down",
    preset: "solved", goalSetup: oriented,
    description: "Flip the whole cube so yellow is underneath. Bring a twisted corner to bottom front-right by turning the whole cube. Leave each corner in its current spot, even if its side colors don’t match yet.",
    notes: [
      "Keep the same front face now. Repeat R U R' U' until that corner’s yellow sticker faces down. Finish every group, including the last U'. The upper layers will look mixed up for a while.",
      "Turn only the bottom layer (D, D' or D2) to bring the next twisted corner to bottom front-right. Skip corners already facing down. When the bottom is all yellow, turn D as needed to match the four side edges to their centers.",
    ],
    check: "The bottom is solid yellow, all edges match and the top two layers are solved. The bottom corners can still be in the wrong places.",
    examples: [
      example(oriented, "right", "Yellow faces right · two groups", "Do two complete groups. D brings the next corner in with yellow facing front. Do four groups, then D' lines up the edges.", twist),
      example(oriented, "front", "Yellow faces front · four groups", "Do four complete groups. D2 skips a finished corner. Do two groups on the next corner, then D2 to line up the edges.", `(${trigger})4 D2 (${trigger})2 D2`),
    ],
  },
  {
    id: "position-corners", label: "7. Place corners", title: "Move the yellow corners home",
    preset: "solved", goalSetup: solved,
    description: "Keep yellow down and the same face in front. Match corners to bottom edges first. Once they all match, line up the edges with their centers.",
    notes: [],
    check: "All six faces are solid colors.",
    examples: cornerExamples,
  },
];
