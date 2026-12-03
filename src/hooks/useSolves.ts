import type { Penalty } from "../core/penalties";
import type { EventId } from "../core/events";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOptionalAccount } from "../accounts/AccountProvider";
import { createScopedSolveRepository } from "../accounts/scopedRepositories";
import {
  defaultSessionId,
  type Solve,
} from "../data/solves";
export function useSolves() {
  const account = useOptionalAccount();
  const scope = account?.scope ?? { kind: "guest" as const };
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const repo = useMemo(
    () => createScopedSolveRepository(() => scopeRef.current),
    [],
  );
  const dataVersion = account?.dataVersion ?? 0;
  const scopeKey =
    scope.kind === "account"
      ? `${scope.accountId}:${scope.generation}:${dataVersion}`
      : `guest:${dataVersion}`;
  const [solves, setSolves] = useState<Solve[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [unsaved, setUnsaved] = useState<Solve | null>(null);
  const reload = useCallback(async () => {
    try {
      const rows = await repo.list();
      setSolves(rows);
      setError("");
    } catch {
      setError("Local history could not be loaded. Reload to try again.");
    } finally {
      setLoading(false);
    }
  }, [repo]);
  useEffect(() => {
    void reload();
  }, [reload, scopeKey]);
  async function save(solve: Solve) {
    setPending(true);
    try {
      await repo.put(solve);
      setSolves((rows) => [
        solve,
        ...rows.filter((row) => row.id !== solve.id),
      ]);
      setUnsaved(null);
      setError("");
      account?.notifyLocalWrite();
    } catch {
      setUnsaved(solve);
      setError("This solve could not be saved. Keep this page open and retry.");
    } finally {
      setPending(false);
    }
  }
  async function setPenalty(id: string, penalty: Penalty) {
    setPending(true);
    try {
      const updated = await repo.setManualPenalty(id, penalty);
      setSolves((rows) => rows.map((row) => (row.id === id ? updated : row)));
      setError("");
      account?.notifyLocalWrite();
      return true;
    } catch {
      setError("Could not update the penalty. Your saved result is unchanged.");
      return false;
    } finally {
      setPending(false);
    }
  }
  async function remove(id: string) {
    setPending(true);
    try {
      await repo.remove(id);
      setSolves((rows) => rows.filter((s) => s.id !== id));
      setError("");
      account?.notifyLocalWrite();
    } catch {
      setError("Could not delete the solve. Your history is unchanged.");
    } finally {
      setPending(false);
    }
  }
  async function clear(eventId?: EventId, sessionId?: string) {
    setPending(true);
    try {
      await repo.clear(eventId, sessionId);
      if (eventId && sessionId) {
        setSolves((rows) =>
          rows.filter((s) => {
            const ev = s.eventId ?? "333";
            const sid = s.sessionId ?? defaultSessionId(ev);
            return !(ev === eventId && sid === sessionId);
          }),
        );
      } else if (eventId) {
        setSolves((rows) => rows.filter((s) => (s.eventId ?? "333") !== eventId));
      } else {
        setSolves([]);
      }
      setError("");
      account?.notifyLocalWrite();
    } catch {
      setError("Could not clear history. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return {
    solves,
    loading,
    error,
    pending,
    unsaved,
    reload,
    save,
    remove,
    clear,
    setPenalty,
  };
}
