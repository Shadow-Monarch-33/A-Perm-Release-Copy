import type { EventId } from "./events";
import { getPuzzle } from "./events";

export async function renderPuzzleSvg(eventId: EventId, scramble: string): Promise<string> {
  const { puzzles } = await import("cubing/puzzles");
  const def = getPuzzle(eventId);
  const p = puzzles[def.cubingPuzzleId];
  if (!p || typeof p.svg !== "function" || typeof p.kpuzzle !== "function") {
    throw new Error(`Preview unavailable for ${def.name}`);
  }

  const [kp, svgSource] = await Promise.all([p.kpuzzle(), p.svg()]);

  if (typeof document === "undefined") {
    return svgSource;
  }

  const { ExperimentalSVGAnimator } = await import("cubing/twisty");
  const animator = new ExperimentalSVGAnimator(kp, svgSource);
  const pattern = kp.defaultPattern().applyAlg(scramble);
  animator.drawPattern(pattern);
  return animator.svgElement.outerHTML;
}
