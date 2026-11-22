import { useCallback, useEffect, useMemo, useState } from "react";
import type { EventId } from "../core/events";
import type { Solve } from "../data/solves";
import {
  archiveSessionInState,
  createSessionInState,
  deleteSessionInState,
  getActiveSessionId,
  readSessionsState,
  reconcileSessionsWithSolves,
  renameSessionInState,
  restoreSessionInState,
  selectSessionInState,
  writeSessionsState,
  type SessionsState,
  type SolvingSession,
} from "../data/sessions";

export function useSessions(activeEvent: EventId, solves: readonly Solve[]) {
  const [state, setState] = useState<SessionsState>(() =>
    readSessionsState(localStorage, activeEvent),
  );
  const [storageError, setStorageError] = useState("");

  const persist = useCallback((next: SessionsState) => {
    try {
      writeSessionsState(localStorage, next);
      setStorageError("");
    } catch {
      setStorageError("Session changes could not be saved locally.");
    }
  }, []);

  useEffect(() => {
    setState((prev) => {
      const reconciled = reconcileSessionsWithSolves(prev, solves, activeEvent);
      if (reconciled !== prev) persist(reconciled);
      return reconciled;
    });
  }, [solves, activeEvent, persist]);

  const updateState = useCallback(
    (updater: (prev: SessionsState) => SessionsState) => {
      setState((prev) => {
        const next = updater(prev);
        if (next !== prev) persist(next);
        return next;
      });
    },
    [persist],
  );

  const activeSessionId = useMemo(
    () => getActiveSessionId(state, activeEvent),
    [state, activeEvent],
  );

  const sessionsForEvent = useCallback(
    (eventId: EventId, includeArchived = false): SolvingSession[] =>
      state.sessions.filter(
        (s) => s.eventId === eventId && (includeArchived || !s.archived),
      ),
    [state.sessions],
  );

  const activeSession = useMemo(
    () =>
      state.sessions.find((s) => s.id === activeSessionId) ??
      sessionsForEvent(activeEvent)[0],
    [state.sessions, activeSessionId, sessionsForEvent, activeEvent],
  );

  const createSession = useCallback(
    (eventId: EventId, name: string) => {
      updateState((prev) => createSessionInState(prev, eventId, name));
    },
    [updateState],
  );

  const renameSession = useCallback(
    (sessionId: string, name: string) => {
      updateState((prev) => renameSessionInState(prev, sessionId, name));
    },
    [updateState],
  );

  const selectSession = useCallback(
    (eventId: EventId, sessionId: string) => {
      updateState((prev) => selectSessionInState(prev, eventId, sessionId));
    },
    [updateState],
  );

  const archiveSession = useCallback(
    (sessionId: string) => {
      updateState((prev) => archiveSessionInState(prev, sessionId));
    },
    [updateState],
  );

  const restoreSession = useCallback(
    (sessionId: string) => {
      updateState((prev) => restoreSessionInState(prev, sessionId));
    },
    [updateState],
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      updateState((prev) => deleteSessionInState(prev, sessionId));
    },
    [updateState],
  );

  const reload = useCallback(() => {
    setState(
      reconcileSessionsWithSolves(
        readSessionsState(localStorage, activeEvent),
        solves,
        activeEvent,
      ),
    );
  }, [activeEvent, solves]);

  return {
    state,
    sessions: state.sessions,
    activeSessionId,
    activeSession,
    storageError,
    reload,
    sessionsForEvent,
    getSessionIdForEvent: (eventId: EventId) =>
      getActiveSessionId(state, eventId),
    createSession,
    renameSession,
    selectSession,
    archiveSession,
    restoreSession,
    deleteSession,
  };
}
