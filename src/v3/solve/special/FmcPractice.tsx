import { PassiveMiniTimer } from "../../../components/TimerReadout";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SpecialAttemptInput } from "./specialHistory";
import { FMC_LIMIT_MS, FMC_TEXT_LIMIT, fmcClock, gradeFmc, newFmcScramble } from "./fmcEngine";

type Sheet = { scramble: string; start: number; solution: string; lockedAt?: number };
const KEY = "aperm-fmc-sheet-v1";

function restore(): Sheet | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || "null") as Partial<Sheet> | null;
    if (!s || typeof s.scramble !== "string" || !s.scramble || s.scramble.length > 512 ||
        typeof s.solution !== "string" || s.solution.length > FMC_TEXT_LIMIT ||
        typeof s.start !== "number" || !Number.isFinite(s.start) || s.start <= 0 ||
        (s.lockedAt !== undefined && (typeof s.lockedAt !== "number" || !Number.isFinite(s.lockedAt)))) return null;
    return s as Sheet;
  } catch { return null; }
}

function persist(s: Sheet | null): void {
  try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); }
  catch { /* In-memory play remains available if storage is disabled. */ }
}

export function FmcPractice({ onSave, onActiveChange }: {
  onSave: (attempt: SpecialAttemptInput) => void; onActiveChange: (active: boolean) => void;
}) {
  const [sheet, setSheet] = useState<Sheet | null>(restore);
  const current = useRef(sheet);
  const [busy, setBusy] = useState<"prepare" | "grade" | null>(null);
  const job = useRef(false);
  const mounted = useRef(false);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const [result, setResult] = useState<SpecialAttemptInput | null>(null);
  const [pendingSave, setPendingSave] = useState<SpecialAttemptInput | null>(null);
  const onSaved = useRef(onSave);
  onSaved.current = onSave;

  const replace = useCallback((s: Sheet | null) => {
    current.current = s; persist(s); setSheet(s);
  }, []);

  const finish = useCallback(async () => {
    const s = current.current;
    if (!s || job.current) return;
    job.current = true;
    const lockedAt = s.lockedAt ?? Math.min(Date.now(), s.start + FMC_LIMIT_MS);
    const snapshot = { ...s, lockedAt };
    replace(snapshot); setNow(lockedAt); setBusy("grade"); setDiscarding(false); setError("");
    try {
      const grade = await gradeFmc(snapshot.scramble, snapshot.solution);
      if (!mounted.current) return;
      const record: SpecialAttemptInput = { eventId: "333fm", scrambles: [snapshot.scramble],
        solution: snapshot.solution, durationMs: Math.max(0, lockedAt - snapshot.start), ...grade };
      try { onSaved.current(record); }
      catch {
        setPendingSave(record); setError("Couldn’t save this result. Your submitted sheet has been kept.");
        return;
      }
      replace(null); setResult(record);
    } catch {
      if (mounted.current) setError("Couldn’t check this solution. Your submitted sheet is locked and ready to retry.");
    } finally {
      job.current = false;
      if (mounted.current) setBusy(null);
    }
  }, [replace]);

  const retrySave = () => {
    if (!pendingSave || job.current) return;
    job.current = true;
    try {
      onSaved.current(pendingSave); setResult(pendingSave);
      replace(null); setPendingSave(null); setError("");
    } catch { setError("Still couldn’t save this result. Your submitted sheet has been kept."); }
    finally { job.current = false; }
  };

  const start = async () => {
    if (job.current || current.current) return;
    job.current = true; setBusy("prepare"); setError(""); setResult(null);
    try {
      const scramble = await newFmcScramble();
      if (!mounted.current) return;
      const startAt = Date.now();
      setNow(startAt); replace({ scramble, start: startAt, solution: "" });
    } catch { if (mounted.current) setError("Couldn’t prepare a scramble. Try again."); }
    finally { job.current = false; if (mounted.current) setBusy(null); }
  };

  const recording = !!sheet || !!busy;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { onActiveChange(recording); }, [recording, onActiveChange]);
  useEffect(() => () => onActiveChange(false), [onActiveChange]);

  const startAt = sheet?.start;
  useEffect(() => {
    if (startAt === undefined) return;
    const tick = () => {
      const s = current.current;
      if (!s || job.current) return;
      const t = Date.now();
      if (s.lockedAt !== undefined) return;
      if (t >= s.start + FMC_LIMIT_MS) { void finish(); return; }
      setNow(t);
    };
    // Re-grade a locked sheet after reload without letting the solution change.
    if (current.current?.lockedAt !== undefined) void finish();
    else tick();
    const id = window.setInterval(tick, 250);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(id); window.removeEventListener("focus", tick); document.removeEventListener("visibilitychange", tick); };
  }, [startAt, finish]);

  const remaining = sheet ? Math.max(0, sheet.start + FMC_LIMIT_MS - (sheet.lockedAt ?? now)) : FMC_LIMIT_MS;
  const lock = !!busy || sheet?.lockedAt !== undefined;
  const discard = () => {
    if (job.current || !current.current) return;
    if (Date.now() >= current.current.start + FMC_LIMIT_MS) { void finish(); return; }
    replace(null); setError(""); setDiscarding(false);
  };

  return <div className="special-stack">
    {!sheet ? <section className="special-panel special-stack">
      {result ? <div className="special-summary" role="status">
        <h2>{result.outcome === "ok" ? result.moves + (result.moves === 1 ? " move" : " moves") : "DNF"}</h2>
        {result.reason && <p>{result.reason}</p>}
      </div> : <><h2>Fewest moves</h2><p>Find your shortest solution in 60 minutes. The scramble appears when you start.</p></>}
      <div className="special-actions"><button type="button" className="v3-pill-btn" onClick={start} disabled={!!busy}>
        {busy === "prepare" ? "Preparing scramble…" : result ? "New attempt" : "Start attempt"}
      </button></div>
    </section> : <>
      <section className="special-panel special-stack" aria-label="Attempt clock and scramble">
        <PassiveMiniTimer label="Time remaining" value={fmcClock(remaining)} phase={remaining <= 300000 ? "late" : "running"} />
        {!lock && remaining <= 300000 && <small role="status">Five minutes or less remaining</small>}
        <div><small>Scramble</small><p className="special-scramble">{sheet.scramble}</p></div>
      </section>
      <section className="special-panel special-stack">
        <label className="special-field"><strong>Final solution</strong>
          <textarea aria-describedby="fmc-solution-hint" placeholder="Enter moves in order" spellCheck={false}
            autoCapitalize="off" autoCorrect="off" disabled={lock} maxLength={FMC_TEXT_LIMIT}
            value={sheet.solution} onChange={e => {
              const s = current.current;
              if (!s || s.lockedAt !== undefined || job.current) return;
              if (Date.now() >= s.start + FMC_LIMIT_MS) { void finish(); return; }
              replace({ ...s, solution: e.currentTarget.value });
            }} />
        </label>
        <small id="fmc-solution-hint">Write your own solution. Your entry is submitted when time runs out.</small>
        {pendingSave && <div className="special-summary" role="status">
          {pendingSave.outcome === "ok" ? pendingSave.moves + " moves" : "DNF: " + pendingSave.reason}
        </div>}
        {discarding ? <div className="special-actions">
          <span>Discard this attempt without saving?</span>
          <button className="v3-pill-btn" type="button" onClick={() => setDiscarding(false)}>Keep solving</button>
          <button className="v3-pill-btn" type="button" onClick={discard}>Discard</button>
        </div> : <div className="special-actions">
          <button className="v3-pill-btn" type="button" disabled={!!busy || (!sheet.solution.trim() && sheet.lockedAt === undefined)} onClick={() => pendingSave ? retrySave() : void finish()}>
            {pendingSave ? "Retry save" : busy === "grade" ? "Checking…" : sheet.lockedAt !== undefined ? "Retry check" : "Submit solution"}
          </button>
          <button className="v3-pill-btn" type="button" disabled={lock} onClick={() => setDiscarding(true)}>Cancel attempt</button>
        </div>}
      </section>
    </>}
    {error && <p className="special-error" role="alert">{error}</p>}
  </div>;
}
