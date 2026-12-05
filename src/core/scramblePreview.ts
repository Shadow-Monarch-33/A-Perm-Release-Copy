import type { EventId } from "./events";
import { getPuzzle } from "./events";

export async function renderPuzzleSvgElement(
  eventId: EventId,
  scramble: string,
  options: { compactSquare1?: boolean } = {},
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
  const svg = animator.svgElement;
  if (eventId === "sq1" && options.compactSquare1) {
    layoutSquare1Preview(svg);
  }
  return svg;
}

// Preserve cubing.js's scrambled facelets and cut markers, but present the
// two layers side by side in the Solve panel. The gray regions in the SDK
// hyperorbit SVG represent unused facelets, not actual stickers.
function layoutSquare1Preview(svg: SVGElement) {
  const top = svg.querySelector('g[id="TOP"]');
  const bottom = svg.querySelector('g[id="BOTTOM"]');
  const equator = svg.querySelector('g[id="EQUATOR"]');
  const cuts = svg.querySelectorAll<SVGLineElement>('g[id="DIAGONALS"] line');
  if (!top || !bottom || !equator || cuts.length !== 2 ||
    svg.getAttribute("viewBox") !== "0 0 360 552") return;

  const defs = svg.querySelector("defs");
  for (const facelet of svg.querySelectorAll<SVGElement>(
    'polygon[id^="WEDGES-"], rect[id^="EQUATOR-"]',
  )) {
    const id = facelet.style.fill.match(/#([^"')]+)["']?\)/)?.[1];
    const color = id ? defs?.querySelector(`[id="${id}"] stop`)?.getAttribute("stop-color") : null;
    if (!color) continue;
    if (/^(#d8d8d8|rgb\(216,216,216\))$/i.test(color.replace(/\s/g, ""))) {
      facelet.remove();
    } else {
      facelet.style.fill = color;
    }
  }

  bottom.setAttribute("transform", "translate(345 -31)");
  for (const cut of cuts) {
    if (cut.id === "BOTTOM") cut.setAttribute("transform", "translate(304 -288)");
    // Keep the orientation marks on the faces when a side shrinks.
    for (const axis of ["x", "y"] as const) {
      const start = cut[`${axis}1`].baseVal.value;
      const end = cut[`${axis}2`].baseVal.value;
      cut.setAttribute(`${axis}1`, String(start + .23 * (end - start)));
      cut.setAttribute(`${axis}2`, String(end - .23 * (end - start)));
    }
    cut.setAttribute("stroke-width", "3");
  }
  equator.setAttribute("transform", "translate(196 321)");
  svg.querySelector('g[id="sq1-fancy"]')?.setAttribute("stroke", "none");
  svg.setAttribute("viewBox", "51 -10 606 367");
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.style.removeProperty("max-width");
  svg.style.removeProperty("max-height");

  for (const [label, x] of [["Top", "202"], ["Bottom", "506"]]) {
    const text = document.createElementNS(svg.namespaceURI, "text");
    text.setAttribute("class", "square1-preview-label");
    text.setAttribute("x", x);
    text.setAttribute("y", "302");
    text.setAttribute("text-anchor", "middle");
    text.textContent = label;
    svg.appendChild(text);
  }
}
