import { isEventId, type EventId } from "../core/events";
import { defaultSessionId, type Solve } from "./solves";

export const sessionsKey = "cubelab-sessions";
export const DEFAULT_SESSION_NAME = "Main Session";

export interface SolvingSession {
  id: string;
  eventId: EventId;
  name: string;
  createdAt: number;
  updatedAt: number;
  archived: boolean;
  isDefault?: boolean;
}

export interface SessionsState {
  version: 1;
  sessions: SolvingSession[];
  selectedByEvent: Partial<Record<EventId, string>>;
}

export function createDefaultSession(
  eventId: EventId,
  now = Date.now(),
): SolvingSession {
  return {
    id: defaultSessionId(eventId),
    eventId,
    name: DEFAULT_SESSION_NAME,
    createdAt: now,
    updatedAt: now,
    archived: false,
    isDefault: true,
  };
}

export function createInitialSessionsState(
  activeEvent: EventId = "333",
  now = Date.now(),
): SessionsState {
  const def = createDefaultSession(activeEvent, now);
  return {
    version: 1,
    sessions: [def],
    selectedByEvent: { [activeEvent]: def.id },
  };
}

function isSessionRecord(value: unknown): value is SolvingSession {
  if (!value || typeof value !== "object") return false;
  const s = value as SolvingSession;
  return (
    typeof s.id === "string" &&
    s.id.trim().length > 0 &&
    isEventId(s.eventId) &&
    typeof s.name === "string" &&
    s.name.trim().length > 0 &&
    typeof s.createdAt === "number" &&
    Number.isFinite(s.createdAt) &&
    typeof s.updatedAt === "number" &&
    Number.isFinite(s.updatedAt) &&
    typeof s.archived === "boolean"
  );
}

export function normalizeSessionsState(
  value: unknown,
  activeEvent: EventId = "333",
  now = Date.now(),
): SessionsState {
  if (
    !value ||
    typeof value !== "object" ||
    (value as { version?: unknown }).version !== 1
  ) {
    return createInitialSessionsState(activeEvent, now);
  }
  const raw = value as Record<string, unknown>;
  const seenIds = new Set<string>();
  const sessions: SolvingSession[] = [];
  if (Array.isArray(raw.sessions)) {
    for (const item of raw.sessions) {
      if (!isSessionRecord(item) || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      sessions.push({
        id: item.id,
        eventId: item.eventId,
        name: item.name.trim(),
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        archived: item.archived,
        ...(item.isDefault ? { isDefault: true } : {}),
      });
    }
  }

  const selectedByEvent: Partial<Record<EventId, string>> = {};
  if (raw.selectedByEvent && typeof raw.selectedByEvent === "object") {
    for (const [k, v] of Object.entries(
      raw.selectedByEvent as Record<string, unknown>,
    )) {
      if (!isEventId(k) || typeof v !== "string") continue;
      const match = sessions.find(
        (s) => s.id === v && s.eventId === k && !s.archived,
      );
      if (match) selectedByEvent[k] = match.id;
    }
  }

  return reconcileSessionsWithSolves(
    { version: 1, sessions, selectedByEvent },
    [],
    activeEvent,
    now,
  );
}

export function readSessionsState(
  storage: Pick<Storage, "getItem">,
  activeEvent: EventId = "333",
  now = Date.now(),
): SessionsState {
  const raw = storage.getItem(sessionsKey);
  if (raw === null) return createInitialSessionsState(activeEvent, now);
  try {
    return normalizeSessionsState(JSON.parse(raw), activeEvent, now);
  } catch {
    return createInitialSessionsState(activeEvent, now);
  }
}

export function writeSessionsState(
  storage: Pick<Storage, "setItem">,
  state: SessionsState,
): void {
  storage.setItem(sessionsKey, JSON.stringify(state));
}

/**
 * Ensures every puzzle with existing solves (and the active event) has its
 * deterministic default session and any referenced session IDs, idempotently.
 */
export function reconcileSessionsWithSolves(
  state: SessionsState,
  solves: readonly Solve[],
  activeEvent: EventId,
  now = Date.now(),
): SessionsState {
  let sessions = state.sessions;
  let selectedByEvent = state.selectedByEvent;
  let changed = false;

  const ensureSessionsCopy = () => {
    if (sessions === state.sessions) sessions = [...state.sessions];
    changed = true;
  };
  const ensureSelectedCopy = () => {
    if (selectedByEvent === state.selectedByEvent) {
      selectedByEvent = { ...state.selectedByEvent };
    }
    changed = true;
  };

  const eventsToCheck = new Set<EventId>([activeEvent]);
  const referencedByEvent = new Map<EventId, Set<string>>();

  for (const solve of solves) {
    const eid: EventId = solve.eventId ?? "333";
    const sid = solve.sessionId ?? defaultSessionId(eid);
    eventsToCheck.add(eid);
    let set = referencedByEvent.get(eid);
    if (!set) {
      set = new Set<string>();
      referencedByEvent.set(eid, set);
    }
    set.add(sid);
  }

  for (const eid of eventsToCheck) {
    const refs = referencedByEvent.get(eid);
    if (refs) {
      for (const sid of refs) {
        if (!sessions.some((s) => s.id === sid && s.eventId === eid)) {
          ensureSessionsCopy();
          if (sid === defaultSessionId(eid)) {
            sessions.push(createDefaultSession(eid, now));
          } else {
            sessions.push({
              id: sid,
              eventId: eid,
              name: "Recovered Session",
              createdAt: now,
              updatedAt: now,
              archived: false,
            });
          }
        }
      }
    }

    const activeForEvent = sessions.filter(
      (s) => s.eventId === eid && !s.archived,
    );
    if (activeForEvent.length === 0) {
      const defId = defaultSessionId(eid);
      const existingDefIndex = sessions.findIndex((s) => s.id === defId);
      ensureSessionsCopy();
      if (existingDefIndex >= 0) {
        sessions[existingDefIndex] = {
          ...sessions[existingDefIndex],
          archived: false,
          updatedAt: now,
        };
      } else {
        sessions.push(createDefaultSession(eid, now));
      }
    }

    const currentSel = selectedByEvent[eid];
    const selValid =
      currentSel &&
      sessions.some(
        (s) => s.id === currentSel && s.eventId === eid && !s.archived,
      );
    if (!selValid) {
      const fallback =
        sessions.find(
          (s) =>
            s.id === defaultSessionId(eid) && s.eventId === eid && !s.archived,
        ) ?? sessions.find((s) => s.eventId === eid && !s.archived);
      if (fallback) {
        ensureSelectedCopy();
        selectedByEvent[eid] = fallback.id;
      }
    }
  }

  return changed ? { version: 1, sessions, selectedByEvent } : state;
}

export function getActiveSessionId(
  state: SessionsState,
  eventId: EventId,
): string {
  const selected = state.selectedByEvent[eventId];
  if (
    selected &&
    state.sessions.some(
      (s) => s.id === selected && s.eventId === eventId && !s.archived,
    )
  ) {
    return selected;
  }
  const fallback = state.sessions.find(
    (s) => s.eventId === eventId && !s.archived,
  );
  return fallback?.id ?? defaultSessionId(eventId);
}

export function createSessionInState(
  state: SessionsState,
  eventId: EventId,
  name: string,
  now = Date.now(),
  id = crypto.randomUUID(),
): SessionsState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  const session: SolvingSession = {
    id,
    eventId,
    name: trimmed,
    createdAt: now,
    updatedAt: now,
    archived: false,
  };
  return {
    version: 1,
    sessions: [...state.sessions, session],
    selectedByEvent: { ...state.selectedByEvent, [eventId]: session.id },
  };
}

export function renameSessionInState(
  state: SessionsState,
  sessionId: string,
  name: string,
  now = Date.now(),
): SessionsState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  let found = false;
  const sessions = state.sessions.map((s) => {
    if (s.id !== sessionId) return s;
    found = true;
    return s.name === trimmed ? s : { ...s, name: trimmed, updatedAt: now };
  });
  return found ? { ...state, sessions } : state;
}

export function selectSessionInState(
  state: SessionsState,
  eventId: EventId,
  sessionId: string,
): SessionsState {
  const target = state.sessions.find(
    (s) => s.id === sessionId && s.eventId === eventId && !s.archived,
  );
  if (!target || state.selectedByEvent[eventId] === sessionId) return state;
  return {
    ...state,
    selectedByEvent: { ...state.selectedByEvent, [eventId]: sessionId },
  };
}

export function archiveSessionInState(
  state: SessionsState,
  sessionId: string,
  now = Date.now(),
): SessionsState {
  const target = state.sessions.find((s) => s.id === sessionId);
  if (!target || target.archived) return state;
  const remainingActive = state.sessions.filter(
    (s) => s.eventId === target.eventId && s.id !== sessionId && !s.archived,
  );
  // Keep at least one active session per puzzle so the user always has a target to solve into
  if (remainingActive.length === 0) return state;

  const sessions = state.sessions.map((s) =>
    s.id === sessionId ? { ...s, archived: true, updatedAt: now } : s,
  );
  const selectedByEvent = { ...state.selectedByEvent };
  if (selectedByEvent[target.eventId] === sessionId) {
    const next =
      remainingActive.find((s) => s.isDefault) ?? remainingActive[0];
    selectedByEvent[target.eventId] = next.id;
  }
  return { version: 1, sessions, selectedByEvent };
}

export function restoreSessionInState(
  state: SessionsState,
  sessionId: string,
  now = Date.now(),
): SessionsState {
  const target = state.sessions.find((s) => s.id === sessionId);
  if (!target || !target.archived) return state;
  return {
    ...state,
    sessions: state.sessions.map((s) =>
      s.id === sessionId ? { ...s, archived: false, updatedAt: now } : s,
    ),
  };
}

export function canDeleteSessionInState(
  state: SessionsState,
  sessionId: string,
): boolean {
  const target = state.sessions.find((s) => s.id === sessionId);
  if (!target) return false;
  if (target.archived) return true;
  const remainingActive = state.sessions.filter(
    (s) => s.eventId === target.eventId && s.id !== sessionId && !s.archived,
  );
  return remainingActive.length > 0;
}

export function deleteSessionInState(
  state: SessionsState,
  sessionId: string,
): SessionsState {
  const target = state.sessions.find((s) => s.id === sessionId);
  if (!target || !canDeleteSessionInState(state, sessionId)) return state;
  const remainingActive = state.sessions.filter(
    (s) => s.eventId === target.eventId && s.id !== sessionId && !s.archived,
  );
  const sessions = state.sessions.filter((s) => s.id !== sessionId);
  const selectedByEvent = { ...state.selectedByEvent };
  if (selectedByEvent[target.eventId] === sessionId) {
    const next =
      remainingActive.find((s) => s.isDefault) ?? remainingActive[0];
    if (next) {
      selectedByEvent[target.eventId] = next.id;
    } else {
      delete selectedByEvent[target.eventId];
    }
  }
  return { version: 1, sessions, selectedByEvent };
}
