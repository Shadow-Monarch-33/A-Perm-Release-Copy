import { PassiveMiniTimer } from "../../../components/TimerReadout";
import { useEffect, useRef, useState } from 'react';
import './multiBld.css';
import type { SpecialAttemptInput } from './specialHistory';
import { multiBldClock, multiBldLimitMs, nextMultiBldScramble, scoreMultiBld } from './multiBldRules';

type Phase = 'setup' | 'scrambling' | 'running' | 'review';
type Props = {
  onSave: (attempt: SpecialAttemptInput) => void;
  onActiveChange: (active: boolean) => void;
};

const MAX_CUBES = 100;
const parseCount =(raw: string) => /^\d+$/.test(raw.trim()) && Number.isSafeInteger(Number(raw)) ? Number(raw) : NaN;
async function drawBlindScramble() {
  const { randomScrambleForEvent } = await import('cubing/scramble');
  return (await randomScrambleForEvent('333mbf')).toString();
}

export function MultiBldPractice({ onSave, onActiveChange }: Props) {
  const [phase, setPhase] = useState<Phase>('setup');
  const [count, setCount] = useState('2');
  const [scrambles, setScrambles] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [solvedText, setSolvedText] = useState('');
  const [penaltyText, setPenaltyText] = useState('0');
  const [disqualified, setDisqualified] = useState(false);
  const [error, setError] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const generation = useRef(0);
  const drawing = useRef(false);
  const started = useRef<number | null>(null);
  const saved = useRef(false);
  const activeCallback = useRef(onActiveChange);
  activeCallback.current = onActiveChange;
  const total = parseCount(count);
  // Each cube needs its own scramble drawn one at a time, so keep the setup
  // to a realistic size (the world record is in the 60s).
  const tooMany = total > MAX_CUBES;
  const possible = total >= 2 && !tooMany;
  const limit = possible ? multiBldLimitMs(total) : 0;
  const solved = parseCount(solvedText);
  const penalties = parseCount(penaltyText.trim() === '' ? '0' : penaltyText);
  const result = phase === 'review' && solved >= 0 && solved <= total && penalties >= 0
    && Number.isSafeInteger(limit + penalties * 2000) ? scoreMultiBld(total, solved, elapsed, penalties, disqualified) : null;

  useEffect(() => () => { generation.current++; activeCallback.current(false); }, []);
  useEffect(() => {
    if (phase !== 'running' && phase !== 'review') return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [phase]);
  useEffect(() => {
    if (phase !== 'running') return;
    const sync = () => {
      if (started.current === null) return;
      const current = Math.max(0, Date.now() - started.current);
      setElapsed(Math.min(current, limit));
      if (current >= limit) {
        started.current = null;
        setConfirmDiscard(false);
        setPhase('review');
      }
    };
    const interval = window.setInterval(sync, 160);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    sync();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, [phase, limit]);

  function reset() {
    generation.current++; drawing.current = false; saved.current = false; started.current = null;
    setPhase('setup'); setScrambles([]); setPage(0); setBusy(false); setElapsed(0);
    setSolvedText(''); setPenaltyText('0'); setDisqualified(false); setError(''); setConfirmDiscard(false);
    activeCallback.current(false);
  }
  async function draw() {
    if (drawing.current || !possible) return;
    if (page + 1 < scrambles.length) { setPage(page + 1); return; }
    if (scrambles.length >= total) return;
    const ticket = ++generation.current;
    drawing.current = true;
    setError(''); setBusy(true);
    try {
      const next = await nextMultiBldScramble(scrambles, drawBlindScramble);
      if (generation.current !== ticket) return;
      setScrambles([...scrambles, next]); setPage(scrambles.length); setPhase('scrambling');
    } catch {
      if (generation.current === ticket) setError('Scramble unavailable. Please try again.');
    } finally {
      if (generation.current === ticket) { setBusy(false); drawing.current = false; }
    }
  }
  function start() {
    if (phase !== 'scrambling' || started.current !== null || scrambles.length !== total) return;
    started.current = Date.now(); setElapsed(0); setPhase('running'); setConfirmDiscard(false);
    activeCallback.current(true);
  }
  function finish() {
    if (phase !== 'running' || started.current === null) return;
    const used = Math.max(0, Date.now() - started.current);
    started.current = null; setElapsed(Math.min(used, limit)); setConfirmDiscard(false); setPhase('review');
  }
  function save() {
    if (!result || saved.current) return;
    saved.current = true;
    try {
      onSave({ eventId: '333mbf', outcome: result.outcome, durationMs: result.durationMs,
        attempted: total, solved, scrambles: [...scrambles], points: result.points, penaltyMs: result.penaltyMs, reason: result.reason });
    } catch {
      saved.current = false; setError('Could not save this attempt. Try again.'); return;
    }
    reset();
  }
  const discard = confirmDiscard ? <span className="special-actions">
    <button type="button" className="v3-pill-btn" onClick={reset}>Discard attempt</button>
    <button type="button" className="v3-pill-btn" onClick={() => setConfirmDiscard(false)}>Keep attempt</button>
  </span> : <button type="button" className="v3-pill-btn" onClick={() => setConfirmDiscard(true)}>Cancel</button>;
  return <section className="special-stack multi-bld" aria-label="Multi-Blind practice">
    {phase === 'setup' && <div className="special-panel">
      <h2 className="special-heading">Set up attempt</h2>
      <label className="special-field">Cubes to attempt
        <input type="number" min="2" max={MAX_CUBES} step="1" inputMode="numeric" value={count} disabled={busy}
          onChange={e => { setCount(e.target.value); setError(''); }} /></label>
      <p className="special-summary">{possible ? multiBldClock(limit) + ' limit · memo and execution combined'
        : tooMany ? `Choose ${MAX_CUBES} cubes or fewer.` : 'Choose at least 2 cubes.'}</p>
      <button type="button" className="v3-pill-btn multi-bld-primary" disabled={busy || !possible} onClick={draw}>{busy ? 'Preparing…' : 'Prepare scrambles'}</button>
    </div>}
    {phase === 'scrambling' && <div className="special-panel">
      <h2 className="special-heading">Cube {page + 1} of {total}</h2>
      <p className="special-scramble" aria-live="polite">{scrambles[page]}</p>
      <p className="special-summary">Scramble and cover each cube. Uncover only after starting the clock.</p>
      <div className="special-actions">
        {page > 0 && <button type="button" className="v3-pill-btn" disabled={busy} onClick={() => setPage(page - 1)}>Previous cube</button>}
        {page + 1 < total ? <button type="button" className="v3-pill-btn multi-bld-primary" disabled={busy} onClick={draw}>{busy ? 'Preparing…' : 'Next cube'}</button>
          : <button type="button" className="v3-pill-btn multi-bld-primary" onClick={start}>Start attempt</button>}
        {discard}
      </div>
    </div>}
    {phase === 'running' && <div className="special-panel">
      <h2 className="special-heading">{total} cubes · Multi-Blind</h2>
      <PassiveMiniTimer label="Elapsed time" value={multiBldClock(elapsed)} phase={limit - elapsed <= 60000 ? "late" : "running"} />
      <p className="special-summary">Limit {multiBldClock(limit)}</p>
      <div className="special-actions">
        <button type="button" className="v3-pill-btn multi-bld-primary" onClick={finish}>Finish attempt</button>{discard}
      </div>
    </div>}
    {phase === 'review' && <div className="special-panel">
      <h2 className="special-heading">{elapsed >= limit ? 'Time limit reached' : 'Score attempt'}</h2>
      <PassiveMiniTimer label="Attempt time" value={multiBldClock(result?.durationMs ?? elapsed)} phase="stopped" />
      <div className="multi-bld-score-fields"><label className="special-field">Cubes solved (of {total})
        <input type="number" min="0" max={total} step="1" inputMode="numeric" value={solvedText}
          onChange={e => setSolvedText(e.target.value)} /></label>
      </div><details><summary>Penalties</summary><div className="multi-bld-score-fields">
      <label className="special-field">+2 penalties
        <input type="number" min="0" step="1" inputMode="numeric" value={penaltyText} onChange={e => setPenaltyText(e.target.value)} /></label>
      <label><input type="checkbox" checked={disqualified} onChange={e => setDisqualified(e.target.checked)} /> Mark DNF</label>
      </div></details>
      <p className="special-summary" aria-live="polite">{result ? (result.outcome === 'dnf' ? 'DNF · ' + result.reason :
        result.points + (result.points === 1 ? ' point' : ' points')) : solvedText || penaltyText !== '0' ? 'Check the solved and penalty counts.' : 'Count only cubes solved by the stop time.'}</p>
      <div className="special-actions">
        <button type="button" className="v3-pill-btn multi-bld-primary" disabled={!result} onClick={save}>Save attempt</button>{discard}
      </div>
    </div>}
    {error && <p role="alert" className="special-error">{error}</p>}
  </section>;
}
