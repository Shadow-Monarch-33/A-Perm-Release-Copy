import { useCallback, useEffect, useRef, useState } from "react";
import { challengeRepository as repo, journal } from "./repository";
import type { Entry } from "./engine";

export function useChallenges(previewOnMount = false) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState<Entry | null>(null);
  const busy = useRef(false);
  const active = useRef(!previewOnMount);
  const activating = useRef<Promise<Entry[]> | null>(null);
  const latestRows = useRef(rows);
  latestRows.current = rows;

  // Unlike list(), listRaw() cannot recover a reservation or write a result.
  // Visiting the Race landing is only a preview, not entry into an attempt.
  useEffect(() => {
    const load = () => void (active.current ? repo.list() : repo.listRaw()).then(setRows)
      .catch(() => setError("Challenge history could not load. Reload before continuing."))
      .finally(() => setLoading(false));
    load();
    const onImported = () => { if (!busy.current && !draft) load(); };
    window.addEventListener("aperm:data-imported", onImported);
    return () => window.removeEventListener("aperm:data-imported", onImported);
  }, [draft]);

  const activate = useCallback(() => {
    if (activating.current) return activating.current;
    if (active.current) return Promise.resolve(latestRows.current);
    setLoading(true);
    activating.current = repo.list().then((entries) => {
      active.current = true;
      latestRows.current = entries;
      setRows(entries);
      return entries;
    }).catch((err: unknown) => {
      setError("Challenge history could not load. Reload before continuing.");
      throw err;
    }).finally(() => {
      setLoading(false);
      activating.current = null;
    });
    return activating.current;
  }, []);

  async function save(e: Entry, stopped = false) {
    if (busy.current) return null;
    busy.current = true;
    setPending(true);
    if (stopped) {
      try { journal(e); }
      catch { setError("Recovery journal unavailable; keep this page open until saved."); }
    }
    try {
      const next = await repo.save(e);
      setRows((old) => [next, ...old.filter((row) => row.definition.id !== next.definition.id)]);
      setDraft(null);
      setError("");
      return next;
    } catch {
      setDraft(e);
      setError("Not saved. Keep this page open and retry. If another tab changed this challenge, reload to recover its saved result.");
      return null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { rows, loading, error, pending, draft, save, activate };
}
