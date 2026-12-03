import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EventId } from "../core/events";
import type { Solve } from "../data/solves";
import { useOptionalAccount } from "../accounts/AccountProvider";
import {
  loadScopedSessionsState,
  saveScopedSessionsDiff,
} from "../accounts/scopedRepositories";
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
  const account = useOptionalAccount();
  const scope = account?.scope ?? { kind: "guest" as const };
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const dataVersion = account?.dataVersion ?? 0;
  const scopeKey =
    scope.kind === "account"
      ? `${scope.accountId}:${scope.generation}:${dataVersion}`
      : `guest:${dataVersion}`;

  const [state, setState] = useState<SessionsState>(() =>
    readSessionsState(localStorage, activeEvent),
  );
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    let stale = false;
    void loadScopedSessionsState(scopeRef.current, activeEvent)
      .then((loaded) => {
        if (!stale) {
          setState(loaded);
          setStorageError("");
        }
      })
      .catch(() => {
        if (!stale) setStorageError("Session changes could not be loaded.");
      });
    return () => {
      stale = true;
    };
  }, [activeEvent, scopeKey]);

  const persist = useCallback(
    (prev: SessionsState, next: SessionsState) => {
      if (scopeRef.current.kind === "guest") {
        try {
          writeSessionsState(localStorage, next);
          setStorageError("");
        } catch {
          setStorageError("Session changes could not be saved locally.");
        }
        return;
      }
      void saveScopedSessionsDiff(scopeRef.current, prev, next)
        .then(() => {
          setStorageError("");
          account?.notifyLocalWrite();
        })
        .catch(() => {
          setStorageError("Session changes could not be saved locally.");
        });
    },
    [account],
  );

  useEffect(() => {
    setState((prev) => {
      const reconciled = reconcileSessionsWithSolves(prev, solves, activeEvent);
      if (reconciled !== prev) persist(prev, reconciled);
      return reconciled;
    });
  }, [solves, activeEvent, persist]);

  const updateState = useCallback(
    (updater: (prev: SessionsState) => SessionsState) => {
      setState((prev) => {
        const next = updater(prev);
        if (next !== prev) persist(prev, next);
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
    void loadScopedSessionsState(scopeRef.current, activeEvent).then(setState);
  }, [activeEvent]);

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
