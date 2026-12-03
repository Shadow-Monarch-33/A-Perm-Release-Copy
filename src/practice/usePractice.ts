import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOptionalAccount } from "../accounts/AccountProvider";
import { createScopedPracticeRepository } from "../accounts/scopedRepositories";
import type { AccountScope } from "../accounts/types";
import type { Session } from "./session";

export function usePractice() {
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
    () => createScopedPracticeRepository(() => scopeRef.current),
    [],
  );

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [restoredId, setRestoredId] = useState<string | null>(null);
  const [retry, setRetry] = useState<Session | null>(null);
  const retryRef = useRef(retry);
  retryRef.current = retry;
  const busy = useRef(false);

  useEffect(() => {
    let disposed = false;
    setLoading(true);
    const load = () =>
      repo
        .latest()
        .then((s) => {
          if (!disposed) {
            setSession(s);
            setRestoredId(s?.question?.id ?? null);
            setError("");
          }
        })
        .catch(() => {
          if (!disposed) {
            setError(
              "Previous practice could not load. Saved records have not been deleted. You can start a new session.",
            );
          }
        })
        .finally(() => {
          if (!disposed) setLoading(false);
        });
    void load();
    const onImported = () => {
      if (!busy.current && !retryRef.current) void load();
    };
    window.addEventListener("aperm:data-imported", onImported);
    return () => {
      disposed = true;
      window.removeEventListener("aperm:data-imported", onImported);
    };
  }, [repo, scopeKey, dataVersion]);

  async function write(next: Session, expected: number) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    try {
      const saved = await repo.save(next, expected);
      setSession(saved);
      setRetry(null);
      setError("");
      if (saved.status !== "active") {
        account?.notifyLocalWrite();
      }
      return true;
    } catch (e) {
      setRetry(next);
      setError(
        e instanceof Error && e.message.includes("another tab")
          ? "Practice changed in another tab. Reload to continue."
          : "Practice has not saved. Keep this page open and retry before continuing.",
      );
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const listAll = useCallback(() => repo.listAll(), [repo]);

  return {
    session,
    restoredId,
    loading,
    pending,
    error,
    retry,
    listAll,
    commit: (s: Session) =>
      write({ ...s, revision: s.revision + 1, updatedAt: Date.now() }, s.revision),
    retrySave: () => (retry ? write(retry, retry.revision - 1) : false),
  };
}
