import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { History } from "lucide-react";
import {
  readSpecialHistory, saveSpecialAttempt, specialDuration, specialEventNames, specialResult,
  type SpecialAttempt, type SpecialAttemptInput, type SpecialEventId,
} from "./specialHistory";
import "./specialSolve.css";

const Fmc = lazy(() => import("./FmcPractice").then(m => ({ default: m.FmcPractice })));
const Multi = lazy(() => import("./MultiBldPractice").then(m => ({ default: m.MultiBldPractice })));

export function SpecialSolveWorkspace({ eventId, selector, onActiveChange }: {
  eventId: SpecialEventId;
  selector: (locked: boolean) => ReactNode;
  onActiveChange: (active: boolean) => void;
}) {
  const [locked, setLocked] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rows, setRows] = useState<SpecialAttempt[]>([]);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement | null>(null);
  const practice = eventId === "333fm" ? Fmc : Multi;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    try { setRows(readSpecialHistory(window.localStorage)); }
    catch { setError("Local practice history could not be read. It was not changed."); }
  }, []);

  const changeActive = useCallback((value: boolean) => {
    setLocked(value);
    onActiveChange(value);
  }, [onActiveChange]);

  const save = useCallback((result: SpecialAttemptInput) => {
    setRows(saveSpecialAttempt(result, window.localStorage));
    setError("");
  }, []);
  const Practice = practice;
  const attempts = rows.filter(r => r.eventId === eventId);
  return (
    <section className="v3-solve-page special-solve-page" aria-label={specialEventNames[eventId]}>
      <div className="v3-solve-context v3-context-strip">
        <div className="v3-solve-context-left">{selector(locked)}</div>
        <button type="button" className="v3-pill-btn" disabled={locked}
          aria-expanded={historyOpen} aria-controls="special-practice-history"
          onClick={() => setHistoryOpen(open => !open)}>
          <History size={15} aria-hidden="true" /> Practice history
        </button>
      </div>
      <header className="special-page-head">
        <h1 ref={heading} tabIndex={-1}>{specialEventNames[eventId]}</h1>
        <span>Local practice</span>
      </header>
      {error && <p className="special-error" role="alert">{error}</p>}
      <div className="special-workbench">
        <Suspense fallback={<p role="status">Loading practice…</p>}>
          <Practice key={eventId} onSave={save} onActiveChange={changeActive} />
        </Suspense>
      </div>
      <section id="special-practice-history" className="special-panel special-history" hidden={!historyOpen}>
        <h2>Practice history</h2>
        {!attempts.length && <p>No attempts yet.</p>}
        {attempts.length > 0 && <ul>
          {attempts.map(row => <li key={row.id}>
            <details>
              <summary><strong>{specialResult(row)}</strong><span>{new Date(row.recordedAt).toLocaleDateString()}</span></summary>
              {row.eventId === "333fm" && <p>Time used: {specialDuration(row.durationMs)}{row.moves !== undefined ? ` · ${row.moves} moves` : ""}</p>}
              {row.eventId === "333mbf" && <p>{row.solved ?? 0}/{row.attempted ?? 0} cubes · {specialDuration(row.durationMs)}{row.points !== undefined ? ` · ${row.points} points` : ""}</p>}
              {row.reason && <p>{row.reason}</p>}
              {row.solution && <p className="special-scramble">{row.solution}</p>}
              <ol>{row.scrambles.map((scramble, i) => <li key={i} className="special-scramble">{scramble}</li>)}</ol>
            </details>
          </li>)}
        </ul>}
      </section>
    </section>
  );
}
