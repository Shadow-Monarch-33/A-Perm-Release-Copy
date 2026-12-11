import { ollCases } from "../../algorithms/data/oll";
import { pllCases } from "../../algorithms/data/pll";
import { CMLL_42_CASES } from "../../algorithms/data/roux";
import type { ImportedCase } from "../../imports/validation";
import { BASIC_ALGS } from "./algorithmBasics";

/** An alg the Alg Playground knows by name, e.g. "sexy" or "t perm". */
export interface NamedAlg {
  /** How the name is shown, e.g. "T-Perm". */
  name: string;
  alg: string;
  /** Every way of typing it. Compared after nameKey(), so case and spaces don't matter. */
  keys: readonly string[];
  /**
   * When true, the cube starts mixed up in this alg's case (the alg done
   * backwards) and playing the alg solves it.
   */
  solvesCase?: boolean;
}

export type NameIndex = ReadonlyMap<string, NamedAlg>;

/** "T Perm", "t-perm" and "TPERM" all become "tperm". */
export function nameKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`´′]/g, "'")
    .replace(/[^a-z0-9']/g, "");
}

/** Builds the lookup. When two entries share a key, the earlier group wins. */
export function buildNameIndex(groups: readonly (readonly NamedAlg[])[]): NameIndex {
  const index = new Map<string, NamedAlg>();
  for (const group of groups) {
    for (const entry of group) {
      for (const key of [entry.name, ...entry.keys].map(nameKey)) {
        if (key && !index.has(key)) index.set(key, entry);
      }
    }
  }
  return index;
}

/** Other ways people say the trigger names. */
const TRIGGER_ALIASES: Record<string, readonly string[]> = {
  sexy: ["sexy", "sexy move"],
  "inverse-sexy": ["reverse sexy", "anti sexy"],
  sledgehammer: ["sledge"],
  hedgeslammer: ["hedge", "inverse sledgehammer"],
  insert: ["insert"],
  "f-sexy": ["f sexy"],
};

export const TRIGGER_NAMES: readonly NamedAlg[] = BASIC_ALGS.map((item) => ({
  name: item.name,
  alg: item.alg,
  keys: TRIGGER_ALIASES[item.id] ?? [],
  solvesCase: item.solvesCase,
}));

/**
 * PLLs, e.g. "t perm", "ua perm" or "pll t". A bare letter isn't enough,
 * because E, F, y and z are already moves.
 */
export const PLL_NAMES: readonly NamedAlg[] = pllCases
  .filter((item) => item.variants[0])
  .map((item) => ({
    name: `${item.name}-Perm`,
    alg: item.variants[0].notation,
    keys: [`${item.name} perm`, `pll ${item.name}`, `${item.name} pll`,
      ...(item.name === "Jb" ? ["j perm", "pll j", "j pll"] : [])],
    solvesCase: true,
  }));

/** OLLs by number, e.g. "oll 21". */
export const OLL_NAMES: readonly NamedAlg[] = ollCases
  .filter((item) => item.variants[0])
  .map((item) => ({
    name: item.name,
    alg: item.variants[0].notation,
    keys: [],
    solvesCase: true,
  }));

/** Roux CMLLs, e.g. "cmll o1" or "cmll pi3". Needs the "cmll" part, since U1 is a move. */
export const CMLL_NAMES: readonly NamedAlg[] = CMLL_42_CASES.map((item) => {
  const code = item.name.split(" · ")[0];
  return { name: `CMLL ${code}`, alg: item.alg, keys: [`${code} cmll`], solvesCase: true };
});

/** Names the playground knows without loading anything. */
export const BUILT_IN_NAMES: NameIndex = buildNameIndex([
  TRIGGER_NAMES,
  PLL_NAMES,
  OLL_NAMES,
  CMLL_NAMES,
]);

/**
 * Names for a set the app loads from a file (F2L and friends), e.g. "F2L 1"
 * can be typed as "f2l 1" or "f2l1". Uses each case's first alg.
 */
export function importedNames(cases: readonly ImportedCase[], solvesCase = false): NamedAlg[] {
  return cases
    .filter((item) => item.variants[0])
    .map((item) => ({ name: item.name, alg: item.variants[0].notation, keys: [], solvesCase }));
}

/** Sets the playground loads in the background, in lookup order. */
export const LOADED_NAME_SETS = [
  { family: "f2l", solvesCase: true },
  { family: "coll", solvesCase: true },
] as const;
