const faces = "URFDLB";
// Face maps under conjugation by x, y, z respectively, in URFDLB order.
const opposite = {
  L: { face: "R", rotation: "FRDBLU" },
  D: { face: "U", rotation: "UBRDFL" },
  B: { face: "F", rotation: "LUFRDB" },
} as const;
const suffixes = ["", "", "2", "'"];

/** Keep the generated state up to cube rotation, anchoring the DBL corner. */
export function normalize222Scramble(scramble: string): string {
  let orientation = faces;
  const moves: { face: string; amount: number }[] = [];
  for (const token of scramble.trim().split(/\s+/)) {
    if (!/^[URFDLB][2']?$/.test(token)) throw new Error("Unexpected generated 2×2 move");
    let face = orientation[faces.indexOf(token[0])];
    const amount = token[1] === "'" ? 3 : token[1] === "2" ? 2 : 1;
    if (face === "L" || face === "D" || face === "B") {
      const replacement = opposite[face];
      face = replacement.face;
      // L = R x', D = U y', B = F z' on a 2×2. Carry the
      // compensating whole-cube rotation into subsequent moves.
      for (let turns = 0; turns < 4 - amount; turns++) {
        orientation = Array.from(orientation, f => replacement.rotation[faces.indexOf(f)]).join("");
      }
    }
    const last = moves.at(-1);
    if (last?.face === face) {
      last.amount = (last.amount + amount) % 4;
      if (!last.amount) moves.pop();
    } else {
      moves.push({ face, amount });
    }
  }
  return moves.map(({ face, amount }) => face + suffixes[amount]).join(" ");
}
