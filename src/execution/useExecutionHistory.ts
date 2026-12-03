import { useEffect, useMemo, useRef, useState } from "react";
import { useOptionalAccount } from "../accounts/AccountProvider";
import { createScopedExecutionRepository } from "../accounts/scopedRepositories";
import type { AccountScope } from "../accounts/types";
import type { Penalty } from "../core/penalties";
import type { ExecutionAttempt } from "./records";

export function useExecutionHistory() {
  const account = useOptionalAccount();
  const scope: AccountScope = account?.scope ?? { kind: "guest" };
  const scopeKey =
    scope.kind === "account"
      ? `account:${scope.accountId}:${scope.generation}`
      : "guest";
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const dataVersion = account?.dataVersion ?? 0;

  const repo = useMemo(
    () => createScopedExecutionRepository(() => scopeRef.current),
    [],
  );

  const [rows, setRows] = useState<ExecutionAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [unsaved, setUnsaved] = useState<ExecutionAttempt | null>(null);
  const unsavedRef = useRef(unsaved);
  unsavedRef.current = unsaved;
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let disposed = false;
    setLoading(true);
    const load = () =>
      void repo
        .list()
        .then((nextRows) => {
          if (!disposed) {
            setRows(nextRows);
            setLoadFailed(false);
            setError("");
          }
        })
        .catch(() => {
          if (!disposed) {
            setLoadFailed(true);
            setError("Execution history could not load. Reload to retry.");
          }
        })
        .finally(() => {
          if (!disposed) setLoading(false);
        });
    load();
    const onImported = () => {
      if (!busy.current && !unsavedRef.current) load();
    };
    window.addEventListener("aperm:data-imported", onImported);
    return () => {
      disposed = true;
      window.removeEventListener("aperm:data-imported", onImported);
    };
  }, [repo, scopeKey, dataVersion]);

  async function save(a: ExecutionAttempt) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    try {
      await repo.put(a);
      setRows((r) => [a, ...r]);
      setUnsaved(null);
      setError("");
      account?.notifyLocalWrite();
      return true;
    } catch {
      setUnsaved(a);
      setError("Execution not saved. Keep this page open and retry.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function penalty(id: string, p: Penalty) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    try {
      const a = await repo.penalty(id, p);
      setRows((r) => r.map((old) => (old.id === id ? a : old)));
      setError("");
      account?.notifyLocalWrite();
      return true;
    } catch {
      setError("Penalty could not be saved. The stored result is unchanged.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function remove(id: string) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    try {
      await repo.remove(id);
      setRows((r) => r.filter((a) => a.id !== id));
      setError("");
      account?.notifyLocalWrite();
      return true;
    } catch {
      setError("Execution could not be deleted. The stored result is unchanged.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { rows, loading, loadFailed, pending, unsaved, error, save, penalty, remove };
}
