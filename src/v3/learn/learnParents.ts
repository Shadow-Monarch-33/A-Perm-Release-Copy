import { methods } from "../../algorithms/data/methods";
import type { LearnCollectionId } from "./CaseVisual";

/**
 * Where a case collection "lives" inside the Learn hierarchy:
 * Learn → Method (stage tab) → Collection → Case.
 *
 * Collections such as PLL are shared by several methods (CFOP, ZZ, beginner),
 * so the page that opened a collection passes `?from=<method>/<stage>` and the
 * back button returns there. Without it (Learn home quick sets, shared links,
 * refresh) we fall back to the collection's home method below.
 */
export interface LearnParent {
  methodId: string;
  stageId?: string;
}

const DEFAULT_PARENTS: Record<LearnCollectionId, LearnParent> = {
  f2l: { methodId: "cfop", stageId: "f2l" },
  oll: { methodId: "cfop", stageId: "oll" },
  "2look-oll": { methodId: "cfop", stageId: "oll" },
  pll: { methodId: "cfop", stageId: "pll" },
  "2look-pll": { methodId: "cfop", stageId: "pll" },
  cmll: { methodId: "roux", stageId: "cmll" },
  coll: { methodId: "zz", stageId: "ocll" },
};

export function defaultLearnParent(collection: LearnCollectionId): LearnParent {
  return DEFAULT_PARENTS[collection];
}

/** Parses `cfop/oll` (or just `cfop`) from the `from` query param. */
export function parseLearnParent(value: string | null | undefined): LearnParent | undefined {
  if (!value) return undefined;
  const [methodId, stageId] = value.split("/");
  if (!methodId || !methods.some((m) => m.id === methodId)) return undefined;
  return stageId ? { methodId, stageId } : { methodId };
}

export function resolveLearnParent(
  collection: LearnCollectionId,
  from: string | null | undefined,
): LearnParent {
  return parseLearnParent(from) ?? defaultLearnParent(collection);
}

/** Query value for `from`, or undefined when it matches the default (keeps URLs short). */
export function learnParentQueryValue(
  collection: LearnCollectionId,
  parent: LearnParent | undefined,
): string | undefined {
  if (!parent) return undefined;
  const fallback = defaultLearnParent(collection);
  if (parent.methodId === fallback.methodId && parent.stageId === fallback.stageId) {
    return undefined;
  }
  return parent.stageId ? `${parent.methodId}/${parent.stageId}` : parent.methodId;
}

export function learnParentPath(parent: LearnParent): string {
  const base = `/learn/method/${encodeURIComponent(parent.methodId)}`;
  return parent.stageId ? `${base}/${encodeURIComponent(parent.stageId)}` : base;
}

export function learnParentLabel(parent: LearnParent): string {
  return methods.find((m) => m.id === parent.methodId)?.name ?? "Learn";
}

/** Builds a `?a=b&c=d` query string, skipping empty values. */
export function learnQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
