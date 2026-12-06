import { Alg, Move } from "cubing/alg";
import { stageTurnLayout } from "../cube/stagePresets";
import { BUILT_IN_NAMES, nameKey, type NameIndex } from "./algNames";
import { algMoves } from "./algorithmBasics";

/** Longest alg the playground will play. */
export const PLAYGROUND_MAX_MOVES = 60;

export type PlaygroundParse =
  | { ok: true; alg: string; moves: string[]; /** Set when a name like "sexy" was typed. */ name?: string; solvesCase?: boolean }
  | { ok: false; error: string | null };

/** Phones often type ’ or ‘ instead of '. */
function tidy(text: string): string {
  return text.replace(/[’‘`´′]/g, "'").replace(/\s+/g, " ").trim();
}

/**
 * Reads what someone typed into the Alg Playground. Brackets and repeats such
 * as (R U R' U')2 are expanded into plain moves the 3D cube can play.
 * Names such as "sexy" or "inverse sexy" are looked up in `names` first.
 * An empty box is not an error; it just has nothing to play yet.
 */
export function parsePlaygroundAlg(text: string, names: NameIndex = BUILT_IN_NAMES): PlaygroundParse {
  const cleaned = tidy(text);
  if (!cleaned) return { ok: false, error: null };

  const named = names.get(nameKey(cleaned));
  if (named) {
    const result = parsePlaygroundAlg(named.alg, new Map());
    return result.ok ? { ...result, name: named.name, solvesCase: named.solvesCase } : result;
  }

  let nodes;
  try {
    nodes = [...new Alg(cleaned).expand().childAlgNodes()];
  } catch {
    return {
      ok: false,
      error: "That isn't cube notation or a name I know. Use moves like R U R' U', or a name like sexy.",
    };
  }

  const moves: string[] = [];
  for (const node of nodes) {
    const move = node instanceof Move ? node.toString() : null;
    if (!move || !stageTurnLayout(move)) {
      // A word like "sexxy" is probably a misspelt name, not a move.
      if (/^[a-z]{3,}$/i.test(node.toString().replace(/['d]+$/, ""))) {
        return {
          ok: false,
          error: `I don't know "${cleaned}". Try a name like sexy or sune, or moves like R U R' U'.`,
        };
      }
      return {
        ok: false,
        error: `The cube can't do "${move ?? node.toString()}". Try moves like R, U', M2, r or x.`,
      };
    }
    moves.push(move);
  }

  if (moves.length === 0) return { ok: false, error: null };
  if (moves.length > PLAYGROUND_MAX_MOVES) {
    return {
      ok: false,
      error: `That's ${moves.length} moves. The playground can do up to ${PLAYGROUND_MAX_MOVES}.`,
    };
  }

  return { ok: true, alg: moves.join(" "), moves };
}

/**
 * The alg backwards: reverse the order and flip each turn (R ↔ R', R2 stays R2).
 * Doing an alg and then its inverse puts the cube back where it started.
 */
export function invertMoves(moves: readonly string[]): string[] {
  return [...moves].reverse().map((move) => {
    if (move.endsWith("2'")) return move.slice(0, -1);
    if (move.endsWith("2")) return move;
    if (move.endsWith("'")) return move.slice(0, -1);
    return `${move}'`;
  });
}

/**
 * Moves that put a solved cube into an alg's case: the alg done backwards.
 * Do these first, then the alg, and the cube ends solved.
 */
export function caseSetup(alg: string): string {
  return invertMoves(algMoves(alg)).join(" ");
}

/** Ideas to try in the playground, each with something fun to notice. */
export const PLAYGROUND_EXAMPLES: readonly { label: string; alg: string }[] = [
  { label: "Sexy ×6", alg: "(R U R' U')6" },
  { label: "OLL 43", alg: "oll 43" },
  { label: "T-Perm", alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
];
