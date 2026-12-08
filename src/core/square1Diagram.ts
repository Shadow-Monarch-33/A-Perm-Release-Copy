import { readSquare1, SQ1_SIDES } from "./square1State";

const NS = "http://www.w3.org/2000/svg";
const palette: Record<string, string> = {
  U: "#ffff00", D: "#ffffff", F: "#ff0000",
  B: "#ff8800", R: "#02ff00", L: "#0000ff",
};
type Point = readonly [number, number];
function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

// The physical cut rays meet the edge of the solved square at +/-15 degrees
// from a face normal. A corner goes all the way to the square's true vertex.
const rayRadius = 54;
const faceHalf = rayRadius * Math.cos(Math.PI / 12);
const cornerRadius = faceHalf * Math.SQRT2;
const polar = (degrees: number, r: number): Point => {
  const angle = degrees * Math.PI / 180;
  return [r * Math.cos(angle), r * Math.sin(angle)];
};
const inset = ([x, y]: Point): Point => [x * 2 / 3, y * 2 / 3];
function sticker(points: Point[], face: string) {
  return node("polygon", {
    points: points.map(([x, y]) => x.toFixed(3) + "," + y.toFixed(3)).join(" "),
    fill: palette[face], "data-face": face, "data-sq1-sticker": "",
    "vector-effect": "non-scaling-stroke",
  });
}

export function square1Diagram(scramble: string): SVGSVGElement {
  const { top, bottom, flipped } = readSquare1(scramble);
  const svg = node("svg", { viewBox: "0 0 314 166", preserveAspectRatio: "xMidYMid meet" });
  for (const [index, ring] of [top, bottom].entries()) {
    const layer = node("g", {
      transform: "translate(" + (index ? 232 : 83) + " 83)",
      "data-layer": index ? "bottom" : "top",
      "aria-label": index ? "Bottom view" : "Top view",
      stroke: "#000000", "stroke-width": 0.65, "stroke-linejoin": "miter",
    });
    svg.append(layer);
    // The slice is shown from the front in both views, beneath the layers
    // so jutting tips naturally occlude it, as on the physical puzzle.
    const middle = node("g", { "data-sq1-middle": flipped ? "flipped" : "square" });
    const split = -rayRadius * Math.sin(Math.PI / 12);
    const height = 19;
    const y = index ? -faceHalf - height : faceHalf;
    for (const [left, right, face] of [
      [-faceHalf, split, "F"], [split, flipped ? 2 * split + faceHalf : faceHalf, flipped ? "B" : "F"],
    ] as const) {
      middle.append(node("rect", { x: left, y, width: right - left, height, fill: palette[face], "data-face": face, "vector-effect": "non-scaling-stroke" }));
    }
    layer.append(middle);
    for (let slot = 0; slot < 12; slot++) {
      const id = ring[slot];
      // A corner can straddle the zero angle after the last (unsliced) turn.
      if (id === ring[(slot + 11) % 12]) continue;
      const sides = SQ1_SIDES[id];
      const from = (index ? -105 : 105) + slot * 30;
      const rim = [polar(from, rayRadius)];
      if (sides.length === 2) rim.push(polar(from + 30, cornerRadius));
      rim.push(polar(from + sides.length * 30, rayRadius));
      const inner = rim.map(inset);
      const piece = node("g", { "data-sq1-piece": id, "data-slot": slot, "data-span": sides.length });
      piece.append(sticker([[0, 0], ...inner], id < 8 ? "U" : "D"));
      for (let i = 0; i < sides.length; i++) {
        piece.append(sticker([inner[i], rim[i], rim[i + 1], inner[i + 1]], sides[i]));
      }
      layer.append(piece);
    }

  }
  return svg;
}
