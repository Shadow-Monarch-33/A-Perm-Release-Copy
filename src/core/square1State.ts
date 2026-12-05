// Physical pieces in clockwise order as seen looking directly at each face.
// Solved: yellow up, red front, blue left, green right. The two-character
// side sequences follow the perimeter, not the order of SVG primitives.
export const SQ1_SIDES = [
  "FL", "L", "LB", "B", "BR", "R", "RF", "F",
  "F", "FR", "R", "RB", "B", "BL", "L", "LF",
] as const;

const solved = (offset: number) => SQ1_SIDES.slice(offset, offset + 8)
  .flatMap((sides, piece) => Array<number>(sides.length).fill(piece + offset));

export interface Square1State {
  top: number[];
  bottom: number[];
  flipped: boolean;
}

const turn = (ring: number[], n: number) => ring.map((_, i) => ring[(i - n + 12) % 12]);
const clearsSlice = (ring: number[]) => ring[11] !== ring[0] && ring[5] !== ring[6];

export function readSquare1(scramble: string): Square1State {
  let top = solved(0), bottom = solved(8), flipped = false;
  const tokens = /\s*(?:\(\s*(-?\d{1,2})\s*,\s*(-?\d{1,2})\s*\)|(\/))\s*/gy;
  const input = scramble.trim();
  while (tokens.lastIndex < input.length) {
    const move = tokens.exec(input);
    if (!move) throw Error("Square-1 scramble contains unsupported notation.");
    if (move[3]) {
      if (!clearsSlice(top) || !clearsSlice(bottom)) {
        throw Error("Square-1 slash would cut through a corner. Check the preceding turns.");
      }
      const right = top.slice(6);
      top = top.slice(0, 6).concat(bottom.slice(0, 6));
      bottom = right.concat(bottom.slice(6));
      flipped = !flipped;
    } else {
      const [a, b] = move.slice(1, 3).map(Number);
      if (a < -5 || a > 6 || b < -5 || b > 6) {
        throw Error("Square-1 twist amounts must be between -5 and 6.");
      }
      top = turn(top, a);
      bottom = turn(bottom, b);
    }
  }
  return { top, bottom, flipped };
}
