import type { EventId } from "./events";
import { getPuzzle } from "./events";

export async function renderPuzzleSvgElement(
  eventId: EventId,
  scramble: string,
): Promise<SVGElement> {
  const { puzzles } = await import("cubing/puzzles");
  const def = getPuzzle(eventId);
  const p = puzzles[def.cubingPuzzleId];
  if (!p || typeof p.svg !== "function" || typeof p.kpuzzle !== "function") {
    throw new Error(`Preview unavailable for ${def.name}`);
  }

  const [kp, svgSource] = await Promise.all([p.kpuzzle(), p.svg()]);
  if (typeof document === "undefined") {
    throw new Error("SVG DOM rendering requires a browser document");
  }

  const { ExperimentalSVGAnimator } = await import("cubing/twisty");
  const animator = new ExperimentalSVGAnimator(kp, svgSource);
  const pattern = kp.defaultPattern().applyAlg(scramble);
  animator.drawPattern(pattern);
  return animator.svgElement;
}
