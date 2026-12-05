import { Alg, Move } from "cubing/alg";
import { stageTurnLayout } from "../cube/stagePresets";

export function playableMoves(alg: string | undefined): string[] {
  if (!alg) return [];
  try {
    const moves = [...new Alg(alg).expand().childAlgNodes()]
      .filter((node) => node instanceof Move)
      .map((move) => move.toString());
    return moves.every((move) => stageTurnLayout(move) !== null) ? moves : [];
  } catch {
    return [];
  }
}
