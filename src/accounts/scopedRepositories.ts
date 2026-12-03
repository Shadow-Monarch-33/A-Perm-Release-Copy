import { isEventId, type EventId } from "../core/events";
import { isPenalty, type Penalty } from "../core/penalties";
import {
  createSolveRepository,
  defaultSessionId,
  isSolve,
  normalizeSolve,
  type Solve,
  type SolveRepository,
} from "../data/solves";
import {
  createDefaultSession,
  createInitialSessionsState,
  DEFAULT_SESSION_NAME,
  getActiveSessionId,
  readSessionsState,
  sessionsKey,
  writeSessionsState,
  type SessionsState,
  type SolvingSession,
} from "../data/sessions";
import { favoritesKey, normalizeFavorites } from "../algorithms/favorites";
import { isSession, type Session as PracticeSession } from "../practice/session";
import { practiceRepository } from "../practice/repository";
import { isAttempt, type ExecutionAttempt } from "../execution/records";
import { executionRepository } from "../execution/repository";
import { AccountDatabase, type BatchMutationInput } from "./accountDb";
import {
  favoriteEntityId,
  fromSessionDto,
  fromSolveDto,
  toExecutionDto,
  toFavoriteDto,
  toPracticeDto,
  toSessionDto,
  toSolveDto,
} from "./dto";
import { deviceStorageKey } from "./scopeManager";
import type { AccountScope } from "./types";

const IMPORTED_FAVORITES_KEY = "cubelab-imported-favorites";
const guestSolveRepo = createSolveRepository("cubelab");

function dbForScope(scope: AccountScope): AccountDatabase | null {
  return scope.kind === "account" ? new AccountDatabase(scope.accountId) : null;
}

export function createScopedSolveRepository(
  getScope: () => AccountScope,
): SolveRepository {
  return {
    async list(): Promise<Solve[]> {
      const db = dbForScope(getScope());
      if (!db) return guestSolveRepo.list();
      const rows = await db.listEntities("solve");
      return rows
        .map((r) => fromSolveDto(r.payload))
        .filter((s): s is Solve => s !== null)
        .sort((a, b) => b.completedAt - a.completedAt);
    },

    async put(solve: Solve): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return guestSolveRepo.put(solve);
      if (!isSolve(solve)) throw new Error("Invalid solve record");
      const normalized = normalizeSolve(solve);
      const existing = await db.getEntity("solve", normalized.id);
      await db.commitBatchAndOutbox([
        {
          kind: "solve",
          entityId: normalized.id,
          mutation: existing && !existing.deleted ? "update" : "create",
          payload: toSolveDto(normalized),
          updatedAt: normalized.completedAt,
        },
      ]);
    },

    async putMany(solves: readonly Solve[]): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return guestSolveRepo.putMany(solves);
      if (solves.length === 0) return;
      const batch: BatchMutationInput[] = [];
      for (const s of solves) {
        if (!isSolve(s)) throw new Error("Invalid solve record");
        const n = normalizeSolve(s);
        const existing = await db.getEntity("solve", n.id);
        batch.push({
          kind: "solve",
          entityId: n.id,
          mutation: existing && !existing.deleted ? "update" : "create",
          payload: toSolveDto(n),
          updatedAt: n.completedAt,
        });
      }
      await db.commitBatchAndOutbox(batch);
    },

    async setManualPenalty(id: string, penalty: Penalty): Promise<Solve> {
      const db = dbForScope(getScope());
      if (!db) return guestSolveRepo.setManualPenalty(id, penalty);
      if (!isPenalty(penalty)) throw new Error("Invalid penalty");
      const existing = await db.getEntity("solve", id);
      if (!existing || existing.deleted) {
        throw new Error("Solve record not found");
      }
      const parsed = fromSolveDto(existing.payload);
      if (!parsed) throw new Error("Invalid stored solve");
      const updated = normalizeSolve({ ...parsed, manualPenalty: penalty });
      await db.commitBatchAndOutbox([
        {
          kind: "solve",
          entityId: id,
          mutation: "update",
          payload: toSolveDto(updated),
          fieldPatch: { manualPenalty: penalty },
        },
      ]);
      return updated;
    },

    async remove(id: string): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return guestSolveRepo.remove(id);
      const existing = await db.getEntity("solve", id);
      if (!existing || existing.deleted) return;
      await db.commitBatchAndOutbox([
        {
          kind: "solve",
          entityId: id,
          mutation: "delete",
          payload: { id },
        },
      ]);
    },

    async clear(eventId?: EventId, sessionId?: string): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return guestSolveRepo.clear(eventId, sessionId);
      const rows = await db.listEntities("solve");
      const targets = rows
        .map((r) => fromSolveDto(r.payload))
        .filter((s): s is Solve => s !== null)
        .filter((s) => {
          const ev = s.eventId ?? "333";
          const sid = s.sessionId ?? defaultSessionId(ev);
          if (eventId && sessionId) return ev === eventId && sid === sessionId;
          if (eventId) return ev === eventId;
          return true;
        });
      if (targets.length === 0) return;
      await db.commitBatchAndOutbox(
        targets.map((s) => ({
          kind: "solve" as const,
          entityId: s.id,
          mutation: "delete" as const,
          payload: { id: s.id },
        })),
      );
    },
  };
}

export async function loadScopedSessionsState(
  scope: AccountScope,
  activeEvent: EventId,
): Promise<SessionsState> {
  const db = dbForScope(scope);
  if (!db) {
    return readSessionsState(localStorage, activeEvent);
  }
  const rows = await db.listEntities("session");
  const sessions = rows
    .map((r) => fromSessionDto(r.payload))
    .filter((s): s is SolvingSession => s !== null)
    .sort((a, b) => a.createdAt - b.createdAt);

  const selKey = deviceStorageKey(scope, sessionsKey, "selected-sessions");
  let selectedByEvent: Partial<Record<EventId, string>> = {};
  try {
    const raw = localStorage.getItem(selKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (isEventId(k) && typeof v === "string") {
          selectedByEvent[k] = v;
        }
      }
    }
  } catch {
    selectedByEvent = {};
  }

  // Ensure at least one active session exists for the active event.
  // Never auto-recreate a deleted historical ID if a tombstone exists in canonical.
  // Also wait until initial pull completes (lastPullWatermark !== undefined) before
  // committing a new default session to the outbox, so a second device doesn't race
  // with an existing server default-333 session.
  const hasActiveForEvent = sessions.some(
    (s) => s.eventId === activeEvent && !s.archived,
  );
  if (!hasActiveForEvent) {
    const meta = await db.getMeta();
    const defaultId = defaultSessionId(activeEvent);
    const tombstone = await db.getCanonical("session", defaultId);
    const freshId =
      tombstone?.deleted || sessions.some((s) => s.id === defaultId)
        ? `session-${activeEvent}-${Date.now().toString(36)}`
        : defaultId;
    const now = Date.now();
    const freshSession: SolvingSession =
      freshId === defaultId
        ? createDefaultSession(activeEvent, now)
        : {
            id: freshId,
            eventId: activeEvent,
            name: DEFAULT_SESSION_NAME,
            createdAt: now,
            updatedAt: now,
            archived: false,
            isDefault: true,
          };
    if (meta.lastPullWatermark !== undefined) {
      await db.commitBatchAndOutbox([
        {
          kind: "session",
          entityId: freshSession.id,
          mutation: "create",
          payload: toSessionDto(freshSession),
          updatedAt: now,
        },
      ]);
    }
    sessions.push(freshSession);
    selectedByEvent[activeEvent] = freshSession.id;
    localStorage.setItem(selKey, JSON.stringify(selectedByEvent));
  }

  if (sessions.length === 0) {
    return createInitialSessionsState(activeEvent);
  }

  const resolvedSelected = getActiveSessionId(
    { version: 1, sessions, selectedByEvent },
    activeEvent,
  );
  selectedByEvent[activeEvent] = resolvedSelected;

  return {
    version: 1,
    sessions,
    selectedByEvent,
  };
}

export async function saveScopedSessionsDiff(
  scope: AccountScope,
  prev: SessionsState,
  next: SessionsState,
): Promise<void> {
  const db = dbForScope(scope);
  if (!db) {
    writeSessionsState(localStorage, next);
    return;
  }

  const selKey = deviceStorageKey(scope, sessionsKey, "selected-sessions");
  localStorage.setItem(selKey, JSON.stringify(next.selectedByEvent));

  const prevMap = new Map(prev.sessions.map((s) => [s.id, s]));
  const nextMap = new Map(next.sessions.map((s) => [s.id, s]));
  const batch: BatchMutationInput[] = [];

  for (const [id, session] of nextMap) {
    const old = prevMap.get(id);
    if (!old) {
      batch.push({
        kind: "session",
        entityId: id,
        mutation: "create",
        payload: toSessionDto(session),
        updatedAt: session.updatedAt,
      });
    } else if (
      old.name !== session.name ||
      old.archived !== session.archived ||
      old.updatedAt !== session.updatedAt
    ) {
      const fieldPatch: Record<string, unknown> = {};
      if (old.name !== session.name) fieldPatch.name = session.name.trim();
      if (old.archived !== session.archived)
        fieldPatch.archived = session.archived;
      batch.push({
        kind: "session",
        entityId: id,
        mutation: "update",
        payload: toSessionDto(session),
        fieldPatch,
        updatedAt: session.updatedAt,
      });
    }
  }

  for (const [id] of prevMap) {
    if (!nextMap.has(id)) {
      batch.push({
        kind: "session",
        entityId: id,
        mutation: "delete",
        payload: { id },
      });
    }
  }

  if (batch.length > 0) {
    await db.commitBatchAndOutbox(batch);
  }
}

export async function listScopedFavorites(
  scope: AccountScope,
  namespace: "native" | "imported",
  validIds?: ReadonlySet<string>,
): Promise<string[]> {
  const db = dbForScope(scope);
  if (!db) {
    if (namespace === "imported") {
      try {
        const parsed: unknown = JSON.parse(
          localStorage.getItem(IMPORTED_FAVORITES_KEY) ?? "[]",
        );
        return Array.isArray(parsed)
          ? [...new Set(parsed.filter((x): x is string => typeof x === "string"))]
          : [];
      } catch {
        return [];
      }
    }
    try {
      const parsed: unknown = JSON.parse(
        localStorage.getItem(favoritesKey) ?? "null",
      );
      if (validIds) return normalizeFavorites(parsed, validIds);
      const record = parsed as { version?: unknown; caseIds?: unknown } | null;
      if (record?.version === 1 && Array.isArray(record.caseIds)) {
        return [
          ...new Set(
            record.caseIds.filter((x): x is string => typeof x === "string"),
          ),
        ];
      }
      return [];
    } catch {
      return [];
    }
  }

  const rows = await db.listEntities("favorite");
  return rows
    .filter(
      (r) =>
        !r.deleted &&
        r.payload.namespace === namespace &&
        r.payload.starred === true &&
        typeof r.payload.caseId === "string" &&
        (!validIds || validIds.has(r.payload.caseId)),
    )
    .map((r) => r.payload.caseId as string);
}

export async function setScopedFavorite(
  scope: AccountScope,
  namespace: "native" | "imported",
  caseId: string,
  starred: boolean,
): Promise<void> {
  const db = dbForScope(scope);
  if (!db) {
    const current = await listScopedFavorites(scope, namespace);
    const next = starred
      ? [...new Set([...current, caseId])]
      : current.filter((id) => id !== caseId);
    if (namespace === "imported") {
      localStorage.setItem(IMPORTED_FAVORITES_KEY, JSON.stringify(next));
    } else {
      localStorage.setItem(
        favoritesKey,
        JSON.stringify({ version: 1, caseIds: next }),
      );
    }
    return;
  }

  const entityId = favoriteEntityId(namespace, caseId);
  const existing = await db.getEntity("favorite", entityId);
  const canonical = await db.getCanonical("favorite", entityId);
  const mutation = existing || canonical ? "update" : "create";
  await db.commitBatchAndOutbox([
    {
      kind: "favorite",
      entityId,
      mutation,
      payload: toFavoriteDto(namespace, caseId, starred, Date.now()),
      fieldPatch: { starred },
    },
  ]);
}

export async function clearScopedFavorites(
  scope: AccountScope,
  namespace?: "native" | "imported",
): Promise<void> {
  const db = dbForScope(scope);
  if (!db) {
    if (!namespace || namespace === "native") {
      localStorage.removeItem(favoritesKey);
    }
    if (!namespace || namespace === "imported") {
      localStorage.removeItem(IMPORTED_FAVORITES_KEY);
    }
    return;
  }

  const rows = await db.listEntities("favorite");
  const targets = rows.filter(
    (r) =>
      !r.deleted &&
      r.payload.starred === true &&
      typeof r.payload.caseId === "string" &&
      (!namespace || r.payload.namespace === namespace),
  );
  if (targets.length === 0) return;

  const now = Date.now();
  await db.commitBatchAndOutbox(
    targets.map((r) => {
      const ns = r.payload.namespace === "imported" ? "imported" : "native";
      const caseId = r.payload.caseId as string;
      return {
        kind: "favorite" as const,
        entityId: r.entityId,
        mutation: "update" as const,
        payload: toFavoriteDto(ns, caseId, false, now),
        fieldPatch: { starred: false },
      };
    }),
  );
}

export function createScopedPracticeRepository(getScope: () => AccountScope) {
  function activeKey(scope: AccountScope): string {
    return deviceStorageKey(scope, "cubelab-practice-active", "practice-active");
  }

  function readActiveMap(scope: AccountScope): {
    latestId: string | null;
    sessions: Record<string, PracticeSession>;
  } {
    try {
      const raw = localStorage.getItem(activeKey(scope));
      if (!raw) return { latestId: null, sessions: {} };
      const parsed: unknown = JSON.parse(raw);
      if (isSession(parsed)) {
        return { latestId: parsed.id, sessions: { [parsed.id]: parsed } };
      }
      if (parsed && typeof parsed === "object") {
        const obj = parsed as {
          latestId?: unknown;
          sessions?: Record<string, unknown>;
        };
        const sessions: Record<string, PracticeSession> = {};
        if (obj.sessions && typeof obj.sessions === "object") {
          for (const [id, val] of Object.entries(obj.sessions)) {
            if (isSession(val)) sessions[id] = val;
          }
        }
        const latestId =
          typeof obj.latestId === "string" && sessions[obj.latestId]
            ? obj.latestId
            : null;
        return { latestId, sessions };
      }
    } catch {
      // ignore malformed active practice state
    }
    return { latestId: null, sessions: {} };
  }

  function writeActiveMap(
    scope: AccountScope,
    map: { latestId: string | null; sessions: Record<string, PracticeSession> },
  ): void {
    if (Object.keys(map.sessions).length === 0) {
      localStorage.removeItem(activeKey(scope));
      return;
    }
    localStorage.setItem(activeKey(scope), JSON.stringify(map));
  }

  return {
    async latest(): Promise<PracticeSession | null> {
      const scope = getScope();
      const db = dbForScope(scope);
      if (!db) return practiceRepository.latest();
      const activeMap = readActiveMap(scope);
      if (activeMap.latestId && activeMap.sessions[activeMap.latestId]) {
        return activeMap.sessions[activeMap.latestId];
      }
      const activeList = Object.values(activeMap.sessions).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      );
      if (activeList[0]) return activeList[0];
      const rows = await db.listEntities("practice");
      const sessions = rows
        .map((r) => r.payload as unknown)
        .filter(isSession)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      return sessions[0] ?? null;
    },

    async listAll(): Promise<{
      sessions: PracticeSession[];
      latestId: string | null;
    }> {
      const scope = getScope();
      const db = dbForScope(scope);
      if (!db) return practiceRepository.listAll();
      const rows = await db.listEntities("practice");
      const finalized = rows
        .map((r) => r.payload as unknown)
        .filter(isSession);
      const activeMap = readActiveMap(scope);
      const activeList = Object.values(activeMap.sessions);
      const activeIds = new Set(activeList.map((s) => s.id));
      const combined = [
        ...activeList,
        ...finalized.filter((s) => !activeIds.has(s.id)),
      ].sort((a, b) => b.updatedAt - a.updatedAt);
      return {
        sessions: combined,
        latestId: activeMap.latestId ?? combined[0]?.id ?? null,
      };
    },

    async save(
      next: PracticeSession,
      expectedRevision: number,
    ): Promise<PracticeSession> {
      const scope = getScope();
      const db = dbForScope(scope);
      if (!db) return practiceRepository.save(next, expectedRevision);
      if (!isSession(next) || next.revision !== expectedRevision + 1) {
        throw new Error("Invalid practice record");
      }

      const activeMap = readActiveMap(scope);

      // Active unfinalized rounds stay device-only until ended/finalized.
      if (next.status === "active") {
        activeMap.sessions[next.id] = next;
        activeMap.latestId = next.id;
        writeActiveMap(scope, activeMap);
        return next;
      }

      // Finalized practice session commits atomically to account DB + outbox.
      if (activeMap.sessions[next.id]) {
        delete activeMap.sessions[next.id];
        if (activeMap.latestId === next.id) {
          activeMap.latestId = null;
        }
        writeActiveMap(scope, activeMap);
      }
      const existing = await db.getEntity("practice", next.id);
      await db.commitBatchAndOutbox([
        {
          kind: "practice",
          entityId: next.id,
          mutation: existing && !existing.deleted ? "update" : "create",
          payload: toPracticeDto(next),
          updatedAt: next.updatedAt,
        },
      ]);
      return next;
    },

    async clear(): Promise<void> {
      const scope = getScope();
      const db = dbForScope(scope);
      if (!db) return practiceRepository.clear();
      localStorage.removeItem(activeKey(scope));
      const rows = await db.listEntities("practice");
      if (rows.length === 0) return;
      await db.commitBatchAndOutbox(
        rows.map((r) => ({
          kind: "practice" as const,
          entityId: r.entityId,
          mutation: "delete" as const,
          payload: { id: r.entityId },
        })),
      );
    },
  };
}

export function createScopedExecutionRepository(getScope: () => AccountScope) {
  return {
    async list(variantKey?: string): Promise<ExecutionAttempt[]> {
      const db = dbForScope(getScope());
      if (!db) return executionRepository.list(variantKey);
      const rows = await db.listEntities("execution");
      const all = rows
        .map((r) => r.payload as unknown)
        .filter(isAttempt);
      return variantKey
        ? all.filter((a) => a.variantKey === variantKey)
        : all;
    },

    async put(attempt: ExecutionAttempt): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return executionRepository.put(attempt);
      if (!isAttempt(attempt)) throw new Error("Invalid execution attempt");
      await db.commitBatchAndOutbox([
        {
          kind: "execution",
          entityId: attempt.id,
          mutation: "create",
          payload: toExecutionDto(attempt),
          updatedAt: attempt.completedAt,
        },
      ]);
    },

    async remove(id: string): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return executionRepository.remove(id);
      const existing = await db.getEntity("execution", id);
      if (!existing || existing.deleted) return;
      await db.commitBatchAndOutbox([
        {
          kind: "execution",
          entityId: id,
          mutation: "delete",
          payload: { id },
        },
      ]);
    },

    async clear(): Promise<void> {
      const db = dbForScope(getScope());
      if (!db) return executionRepository.clear();
      const rows = await db.listEntities("execution");
      if (rows.length === 0) return;
      await db.commitBatchAndOutbox(
        rows.map((r) => ({
          kind: "execution" as const,
          entityId: r.entityId,
          mutation: "delete" as const,
          payload: { id: r.entityId },
        })),
      );
    },

    async penalty(id: string, penalty: Penalty): Promise<ExecutionAttempt> {
      const db = dbForScope(getScope());
      if (!db) return executionRepository.penalty(id, penalty);
      if (!isPenalty(penalty)) throw new Error("Invalid penalty");
      const existing = await db.getEntity("execution", id);
      if (!existing || existing.deleted || !isAttempt(existing.payload)) {
        throw new Error("Execution edit failed");
      }
      const next: ExecutionAttempt = {
        ...existing.payload,
        manualPenalty: penalty,
      };
      await db.commitBatchAndOutbox([
        {
          kind: "execution",
          entityId: id,
          mutation: "update",
          payload: toExecutionDto(next),
          fieldPatch: { manualPenalty: penalty },
        },
      ]);
      return next;
    },
  };
}
