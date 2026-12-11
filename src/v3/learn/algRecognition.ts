import { Alg } from "cubing/alg";
import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { casePattern, f2lSolved, lastLayerOriented, orientationClass } from "../../algorithms/cube";
import { ollCases } from "../../algorithms/data/oll";
import { pllCases } from "../../algorithms/data/pll";

const quarterTurns = ["", "U", "U2", "U'"];
const yRotations = ["", "y", "y2", "y'"];
const centerKey = (pattern: KPattern) => pattern.patternData.CENTERS.pieces.join(",");
const pllKey = (pattern: KPattern) => {
  const { CORNERS, EDGES } = pattern.patternData;
  return [...CORNERS.pieces.slice(0, 4), ...EDGES.pieces.slice(0, 4)].join(",");
};
const ollKey = (pattern: KPattern) => {
  const { CORNERS, EDGES } = pattern.patternData;
  return orientationClass(CORNERS.orientation.slice(0, 4), EDGES.orientation.slice(0, 4));
};

export function createAlgRecognizer(cube: KPuzzle) {
  const solved = cube.defaultPattern();
  const rotations = [""];
  const undoRotation = new Map([[centerKey(solved), new Alg("")]]);
  for (const rotation of rotations) {
    for (const axis of ["x", "y", "z"]) {
      const next = new Alg([rotation, axis].filter(Boolean).join(" "));
      const key = centerKey(solved.applyAlg(next));
      if (undoRotation.has(key)) continue;
      undoRotation.set(key, next.invert());
      rotations.push(next.toString());
    }
  }

  const oll = new Map(ollCases.map((item) => [ollKey(casePattern(cube, item)), item.name]));
  const pll = new Map<string, string | null>();
  for (const item of pllCases) {
    const setup = cube.algToTransformation(item.variants[0].setup);
    for (const [i, y] of yRotations.entries()) {
      for (const pre of quarterTurns) for (const post of quarterTurns) {
        const before = cube.algToTransformation([y, pre].filter(Boolean).join(" "));
        const after = cube.algToTransformation([post, yRotations[(4 - i) % 4]].filter(Boolean).join(" "));
        const key = pllKey(solved.applyTransformation(before.applyTransformation(setup).applyTransformation(after)));
        const previous = pll.get(key);
        const name = `${item.name}-Perm`;
        // An ambiguous position should stay unlabeled, not take the last name.
        pll.set(key, previous === undefined || previous === name ? name : null);
      }
    }
  }

  return (alg: string): string | undefined => {
    // Recognize the starting case, not a string match against one published solution.
    const transformation = cube.algToTransformation(alg);
    const rotation = undoRotation.get(centerKey(solved.applyTransformation(transformation)));
    if (!rotation) return;
    const position = solved.applyTransformation(
      transformation.applyTransformation(cube.algToTransformation(rotation)).invert(),
    );
    if (!f2lSolved(position)) return;
    return (lastLayerOriented(position) ? pll.get(pllKey(position)) : oll.get(ollKey(position))) ?? undefined;
  };
}

let recognizer: Promise<ReturnType<typeof createAlgRecognizer>> | undefined;
export function loadAlgRecognizer() {
  return recognizer ??= cube3x3x3.kpuzzle().then(createAlgRecognizer);
}
