import { Alg, Move } from "cubing/alg";

/**
 * Display a flat 3×3 sequence without consecutive turns of the same layer.
 * Never commute turns, strip regrips, or flatten authored groups/comments.
 * Reference data and stable variant IDs retain the source sequence.
 */
export function compactCubeNotation(notation: string): string {
  try {
    const nodes = [...new Alg(notation).childAlgNodes()];
    if (!nodes.every(node => node instanceof Move)) return notation;
    const stack: Move[] = [];
    let changed = false;
    for (const move of nodes) {
      const previous = stack.at(-1);
      if (!previous || !previous.quantum.isIdentical(move.quantum)) {
        stack.push(move);
        continue;
      }
      changed = true;
      stack.pop();
      const sum = ((previous.amount + move.amount) % 4 + 4) % 4;
      if (sum) stack.push(new Move(move.quantum, sum === 3 ? -1 : sum));
    }
    return changed ? stack.map(move => move.toString()).join(" ") : notation;
  } catch {
    // Formatting is not a validator. Don't silently change unsupported notation.
    return notation;
  }
}
