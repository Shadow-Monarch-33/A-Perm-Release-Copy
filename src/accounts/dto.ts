import { isEventId } from "../core/events";
import { isPenalty } from "../core/penalties";
import { normalizeSolve, type Solve } from "../data/solves";
import type { SolvingSession } from "../data/sessions";
import type { Session as PracticeSession } from "../practice/session";
import type { ExecutionAttempt } from "../execution/records";
import type { SyncEntityKind } from "./types";

export interface FavoriteEntityPayload {
  id: string;
  namespace: "native" | "imported";
  caseId: string;
  starred: boolean;
  updatedAt: number;
}

export function entityKey(kind: SyncEntityKind, entityId: string): string {
  return `${kind}:${entityId}`;
}

export function favoriteEntityId(
  namespace: "native" | "imported",
  caseId: string,
): string {
  return `${namespace}:${caseId}`;
}

export function toSolveDto(solve: Solve): Record<string, unknown> {
  const n = normalizeSolve(solve);
  return {
    id: n.id,
    duration: n.duration,
    scramble: n.scramble,
    completedAt: n.completedAt,
    resultVersion: 2,
    inspectionPenalty: n.inspectionPenalty ?? "none",
    manualPenalty: n.manualPenalty ?? "none",
    ...(n.inspectionDuration !== undefined
      ? { inspectionDuration: n.inspectionDuration }
      : {}),
    eventId: isEventId(n.eventId) ? n.eventId : "333",
    sessionId: n.sessionId,
  };
}

export function fromSolveDto(payload: Record<string, unknown>): Solve | null {
  if (
    typeof payload.id !== "string" ||
    typeof payload.duration !== "number" ||
    typeof payload.scramble !== "string" ||
    typeof payload.completedAt !== "number"
  ) {
    return null;
  }
  return normalizeSolve({
    id: payload.id,
    duration: payload.duration,
    scramble: payload.scramble,
    completedAt: payload.completedAt,
    resultVersion: 2,
    inspectionPenalty: isPenalty(payload.inspectionPenalty)
      ? payload.inspectionPenalty
      : "none",
    manualPenalty: isPenalty(payload.manualPenalty)
      ? payload.manualPenalty
      : "none",
    ...(typeof payload.inspectionDuration === "number"
      ? { inspectionDuration: payload.inspectionDuration }
      : {}),
    eventId: isEventId(payload.eventId) ? payload.eventId : "333",
    sessionId:
      typeof payload.sessionId === "string" && payload.sessionId.length > 0
        ? payload.sessionId
        : undefined,
  });
}

export function toSessionDto(session: SolvingSession): Record<string, unknown> {
  return {
    id: session.id,
    eventId: session.eventId,
    name: session.name.trim(),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    archived: Boolean(session.archived),
    ...(session.isDefault ? { isDefault: true } : {}),
  };
}

export function fromSessionDto(
  payload: Record<string, unknown>,
): SolvingSession | null {
  if (
    typeof payload.id !== "string" ||
    !isEventId(payload.eventId) ||
    typeof payload.name !== "string" ||
    typeof payload.createdAt !== "number" ||
    typeof payload.updatedAt !== "number" ||
    typeof payload.archived !== "boolean"
  ) {
    return null;
  }
  return {
    id: payload.id,
    eventId: payload.eventId,
    name: payload.name,
    createdAt: payload.createdAt,
    updatedAt: payload.updatedAt,
    archived: payload.archived,
    ...(payload.isDefault ? { isDefault: true } : {}),
  };
}

export function toFavoriteDto(
  namespace: "native" | "imported",
  caseId: string,
  starred: boolean,
  updatedAt = Date.now(),
): Record<string, unknown> {
  return {
    id: favoriteEntityId(namespace, caseId),
    namespace,
    caseId,
    starred,
    updatedAt,
  };
}

export function toPracticeDto(
  session: PracticeSession,
): Record<string, unknown> {
  // Only finalized/ended practice records are eligible for sync.
  return {
    version: session.version,
    id: session.id,
    revision: session.revision,
    config: session.config,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    status: session.status,
    bag: session.bag,
    question: session.question,
    attempts: session.attempts,
    ...(session.abandonedQuestion
      ? { abandonedQuestion: session.abandonedQuestion }
      : {}),
  };
}

export function toExecutionDto(
  attempt: ExecutionAttempt,
): Record<string, unknown> {
  return {
    version: attempt.version,
    id: attempt.id,
    caseId: attempt.caseId,
    caseName: attempt.caseName,
    family: attempt.family,
    variantId: attempt.variantId,
    variantName: attempt.variantName,
    variantKey: attempt.variantKey,
    notation: attempt.notation,
    setup: attempt.setup,
    setupId: attempt.setupId,
    orientation: attempt.orientation,
    goal: attempt.goal,
    source: attempt.source,
    duration: attempt.duration,
    completedAt: attempt.completedAt,
    manualPenalty: attempt.manualPenalty,
  };
}

export function stablePayloadEquals(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  return stableStringify(a) === stableStringify(b);
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
    .join(",")}}`;
}
