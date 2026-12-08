import type { EventId, PendingEventId } from "./events";

type ScrambleOrientation = { text: string; rule: string; draft?: true };

// Directions describe the solved puzzle before the first move, not the
// rendered camera angle or where the scramble leaves the puzzle.
export function getScrambleOrientation(event: EventId | PendingEventId): ScrambleOrientation {
  switch (event) {
    case "pyram":
      return { text: "Yellow on the bottom, green in front.", rule: "4d2" };
    case "sq1":
      return { text: "Standard colors: yellow up, red front. Keep the smaller middle-slice piece on the left; choose the darker of the two valid fronts.", rule: "4d3" };
    case "clock":
      return { text: "Either side can face you. Start with 12 o’clock up.", rule: "4d4" };
    case "skewb":
      return { text: "White on top, green at the front-left.", rule: "4d5" };
    case "fto":
      return { text: "White on top, green in front.", rule: "4d6", draft: true };
    default:
      return { text: "White on top, darkest adjacent green in front.", rule: "4d1" };
  }
}
