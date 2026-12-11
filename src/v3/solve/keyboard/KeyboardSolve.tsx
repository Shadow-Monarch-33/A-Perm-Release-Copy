import { TimerDigits, TimerStatus } from "../../../components/TimerReadout";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, History as HistoryIcon, Keyboard as KeyboardIcon, Shuffle, X } from "lucide-react";
import { cube3x3x3 } from "cubing/puzzles";
import { randomScrambleForEvent } from "cubing/scramble";
import type { KPattern } from "cubing/kpuzzle";
import { effectiveResult, inspectionPenalty } from "../../../core/penalties";
import { formatTime, INSPECTION_ALERT_MS } from "../../../core/timer";
import { createInspectionAudio } from "../../../core/inspectionAudio";
import type { Preferences } from "../../../data/preferences";
import { useSyncActivity } from "../../../app/ActivityProvider";
import { Dialog } from "../../../components/ui/Dialog";
import { KeyboardCube } from "./KeyboardCube";
import {
  KEY_GROUPS, addKeyboardResult, animateScramble, armKeyboardCube, getKeyboardMove, moveKeyboardCube, prettyMove, readKeyboardResults,
  type KeyboardResult, type KeyboardRun, type ScramblePlayback,
} from "./engine";
import "./keyboardSolve.css";

const EMPTY: readonly string[] = [];
const CONTROL_SPACE = 'button,a[href],summary,[role="button"],[role="menuitem"]';
const EDITABLE = 'input,textarea,select,[contenteditable],[role="textbox"],[role="dialog"],[aria-modal="true"]';

export default function KeyboardSolve({ scope, enabled, onBack, preferences }: {
  scope: string;
  enabled: boolean;
  onBack: () => void;
  preferences: Pick<Preferences, "inspectionWarnings" | "warningSound" | "warningVolume">;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const solved = useRef<KPattern | null>(null);
  const runRef = useRef<KeyboardRun | null>(null);
  const runRequest = useRef(0);
  const live = useRef(false);
  const waiting = useRef(false);
  const inspectionAudio = useRef<ReturnType<typeof createInspectionAudio> | null>(null);
  const warnedInspection = useRef<number | null>(null);
  const { inspectionWarnings, warningSound, warningVolume } = preferences;
  const soundEnabled = inspectionWarnings && warningSound && warningVolume > 0;
  const [patternReady, setPatternReady] = useState(false);
  const [cubeReady, setCubeReady] = useState(false);
  const [cubeError, setCubeError] = useState(false);
  const [viewerGeneration, reloadViewer] = useState(0);
  const [isLoading, setLoading] = useState(false);
  const [run, setRun] = useState<KeyboardRun | null>(null);
  const [playback, setPlayback] = useState<ScramblePlayback | null>(null);
  const [now, setNow] = useState(0);
  const [inspection, setInspection] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [results, setResults] = useState<KeyboardResult[]>([]);
  const [error, setError] = useState("");
  const active = run?.phase === "inspection" || run?.phase === "running";
  useSyncActivity("v3-keyboard-cube", active, "timer", "Keyboard cube");
  const ready = cubeReady && patternReady && !cubeError;

  useEffect(() => {
    live.current = true;
    heading.current?.focus({ preventScroll: true });
    void cube3x3x3.kpuzzle().then(p => {
      if (live.current) { solved.current = p.defaultPattern(); setPatternReady(true); }
    }).catch(() => { if (live.current) setError("The cube engine did not load. Reload to retry."); });
    try { setResults(readKeyboardResults(window.localStorage, scope)); }
    catch { setError("Keyboard history could not be read."); }
    return () => { live.current = false; runRequest.current++; waiting.current = false; };
  }, [scope]);

  useEffect(() => {
    if (!active) return;
    setNow(performance.now());
    const id = window.setInterval(() => setNow(performance.now()), 32);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => () => {
    inspectionAudio.current?.dispose();
    inspectionAudio.current = null;
  }, []);

  const cancel = useCallback(() => {
    inspectionAudio.current?.stopPreview();
    runRequest.current++; waiting.current = false; runRef.current = null;
    setRun(null); setPlayback(null); setLoading(false); setError("");
  }, []);

  const scramble = useCallback(async () => {
    if (!enabled || !ready || !solved.current || waiting.current) return;
    if (runRef.current && runRef.current.phase !== "finished") return;
    const request = ++runRequest.current;
    waiting.current = true; setLoading(true); setError("");
    warnedInspection.current = null;
    if (inspection && soundEnabled) {
      inspectionAudio.current ??= createInspectionAudio();
      inspectionAudio.current.unlock();
    }
    try {
      // This must not consume imported or active scrambles from the physical timer.
      const alg = await randomScrambleForEvent("333");
      if (!live.current || runRequest.current !== request || !solved.current) return;
      const notation = alg.toString();
      const animation = animateScramble(solved.current, notation);
      runRef.current = null; setRun(null);
      setPlayback({id: request, scramble: notation, animation, inspection});
    } catch {
      if (live.current && runRequest.current === request) {
        waiting.current = false; setLoading(false);
        setError("Could not generate the keyboard scramble. Try again.");
      }
    }
  }, [enabled, ready, inspection, soundEnabled]);

  const onPlaybackFinish = useCallback((task: ScramblePlayback) => {
    if (!live.current || runRequest.current !== task.id || !solved.current) return;
    const armedAt = performance.now();
    const next = armKeyboardCube(solved.current, task.scramble, armedAt, task.inspection);
    runRef.current = next; setRun(next); setNow(armedAt);
    waiting.current = false; setLoading(false); setPlayback(null);
  }, []);

  const turn = useCallback((move: string) => {
    if (!enabled || !ready || !runRef.current || waiting.current) return;
    const timestamp = performance.now();
    const prev = runRef.current;
    const next = moveKeyboardCube(prev, move, timestamp);
    if (prev === next) return;
    if (prev.phase === "inspection" && next.phase !== "inspection") inspectionAudio.current?.stopPreview();
    runRef.current = next; setRun(next); setNow(timestamp);
    if (next.phase === "finished" && next.duration !== null) {
      const row = { id: crypto.randomUUID(), duration: next.duration, penalty: next.penalty, turnCount: next.turnCount, recordedAt: Date.now() };
      try { setResults(addKeyboardResult(window.localStorage, scope, row)); }
      catch { setError("Solve complete, but local keyboard history could not be saved."); }
    }
  }, [enabled, ready, scope]);

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!enabled || historyOpen || event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
        event.ctrlKey || event.metaKey || event.altKey || target?.closest(EDITABLE)) return;
      if (event.code === "Space") {
        if (target?.closest(CONTROL_SPACE)) return;
        event.preventDefault();
        void scramble();
      } else if (event.key === "Escape" && (waiting.current || (runRef.current && runRef.current.phase !== "finished"))) {
        event.preventDefault(); cancel();
      } else {
        const move = getKeyboardMove(event.code);
        if (!move || !runRef.current || runRef.current.phase === "finished") return;
        event.preventDefault(); turn(move);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [cancel, enabled, historyOpen, scramble, turn]);

  const phase = playback ? "scrambling" : run?.phase ?? "idle";
  const cannotScramble = !enabled || !ready || isLoading || (run !== null && phase !== "finished");
  const moveAllowed = enabled && ready && run !== null && phase !== "finished";
  const elapsed = run?.startedAt === null || run?.startedAt === undefined ? 0 : Math.max(0, now - run.startedAt);
  const timeSinceInspection = run?.inspectionAt == null ? 0 : Math.max(0, now - run.inspectionAt);
  const judgment = inspectionPenalty(timeSinceInspection);
  const lateInspection = phase === "inspection" && timeSinceInspection >= INSPECTION_ALERT_MS;
  const warnedAt = phase === "inspection" ? run?.inspectionAt : null;
  const shouldWarn = enabled && soundEnabled && lateInspection && judgment === "none";
  useEffect(() => {
    if (!shouldWarn || warnedAt == null || warnedInspection.current === warnedAt) return;
    warnedInspection.current = warnedAt;
    inspectionAudio.current?.warn(8, warningVolume);
  }, [shouldWarn, warnedAt, warningVolume]);
  const time = phase === "inspection" ? judgment !== "none" ? judgment === "dnf" ? "DNF" : "+2" : String(Math.ceil((15000-timeSinceInspection)/1000))
    : run?.duration != null ? effectiveResult({ duration: run.duration, inspectionPenalty: run.penalty }).label : formatTime(elapsed);
  const best = results.reduce<number | null>((best, row) => {
    const value = effectiveResult({ duration: row.duration, inspectionPenalty: row.penalty }).duration;
    return value == null ? best : best === null ? value : Math.min(best, value);
  }, null);

  return <section className="v3-stage-container keyboard-solve" aria-label="Keyboard Cube">
    <header className="keyboard-heading">
      <button type="button" className="v3-back-btn" onClick={onBack} disabled={active} title="Back to timer"><ArrowLeft size={15} aria-hidden /><span>Back to timer</span></button>
      <h1 className="v3-sr-only" data-route-heading ref={heading} tabIndex={-1}>Keyboard Cube</h1>
      <button type="button" className="v3-pill-btn" aria-pressed={inspection} disabled={Boolean(run && phase !== "finished") || isLoading || !enabled} onClick={() => setInspection(x=>!x)}>Inspection {inspection ? "on" : "off"}</button>
      <button type="button" className="v3-pill-btn keyboard-history-trigger"
        aria-label={`Keyboard history (${results.length} ${results.length === 1 ? "solve" : "solves"})`}
        aria-haspopup="dialog" aria-expanded={historyOpen}
        disabled={!enabled || isLoading || Boolean(run && phase !== "finished")}
        onClick={() => setHistoryOpen(true)}><HistoryIcon size={15} aria-hidden /> History</button>
    </header>

    <div className="keyboard-board">
      <div className="keyboard-board-bar">
        <code className="keyboard-scramble" aria-label="Keyboard scramble">{playback?.scramble ?? run?.scramble ?? "—"}</code>
        <div className="keyboard-action-row">
          <button type="button" className="v3-pill-btn keyboard-primary" disabled={cannotScramble} onClick={() => void scramble()}><Shuffle size={15} aria-hidden />{isLoading ? "Scrambling…" : "Scramble"}</button>
          {(isLoading || Boolean(run && phase !== "finished")) && <button type="button" className="v3-pill-btn" onClick={cancel}><X size={15} aria-hidden /> Cancel</button>}
        </div>
      </div>
      <div className="keyboard-stage" data-state={phase}
        data-inspection-tone={phase === "inspection" ? (lateInspection ? "late" : "normal") : undefined}>
        {!cubeError ? <KeyboardCube key={viewerGeneration} scramble={run?.scramble ?? ""} timeline={run?.timeline ?? EMPTY}
          playback={playback} onPlaybackFinish={onPlaybackFinish}
          onReady={() => setCubeReady(true)} onError={() => { cancel(); setCubeReady(false); setCubeError(true); }} />
          : <div className="keyboard-view-error"><p>3D view unavailable.</p><button type="button" className="v3-pill-btn" onClick={() => {setCubeError(false);reloadViewer(n=>n+1);}}>Retry view</button></div>}
        <div className="keyboard-clock aperm-keyboard-clock" data-active={ready && phase !== "scrambling"}
          data-inspection-tone={phase === "inspection" ? (lateInspection ? "late" : "normal") : undefined}>
          <TimerStatus live announce>{phase === "finished" ? "Complete" : phase === "running" ? "Solving" : phase === "inspection" ? (lateInspection && inspectionWarnings ? "Inspection · time low" : "Inspection") : phase === "ready" ? "First turn starts timer" : phase === "scrambling" ? "Scrambling…" : ready ? "Space to scramble" : "Loading cube"}</TimerStatus>
          <TimerDigits as="strong" value={time} label="Keyboard cube time" />
          <small>{run?.turnCount ?? 0} turns{run?.timeline.length ? ` · ${prettyMove(run.timeline[run.timeline.length-1])}` : ""}</small>
        </div>
      </div>
    </div>
    {error && <p role="alert" className="keyboard-error">{error}</p>}

    <section className="keyboard-panel keyboard-keymap" aria-label="Keymap">
      <h2 className="keyboard-keymap-title"><KeyboardIcon size={17} aria-hidden /> Keymap</h2>
      <div className="keyboard-key-groups">
        {KEY_GROUPS.map(group=><section key={group.title}><h3>{group.title}</h3><div className="keyboard-key-grid">
          {group.pairs.map(([key,move])=><button key={key} type="button" aria-label={`Turn ${prettyMove(move)}: ${key}`} disabled={!moveAllowed} onClick={()=>turn(move)}><kbd>{key}</kbd><span>{prettyMove(move)}</span></button>)}
        </div></section>)}
      </div>
    </section>
    <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} className="v3-drawer"
      ariaLabelledBy="keyboard-history-title">
      <header className="v3-drawer-head">
        <div>
          <h2 id="keyboard-history-title">Keyboard history</h2>
          <p className="v3-drawer-sub">{results.length} {results.length === 1 ? "solve" : "solves"} · PB {best === null ? "—" : formatTime(best)}</p>
        </div>
        <button type="button" className="v3-icon-btn" aria-label="Close keyboard history"
          onClick={() => setHistoryOpen(false)}><X size={18} aria-hidden /></button>
      </header>
      <div className="v3-drawer-body">
        {results.length ? <ol className="keyboard-history">{results.map(row=><li key={row.id}><strong>{effectiveResult({ duration: row.duration, inspectionPenalty: row.penalty }).label}</strong><span>{row.turnCount} turns</span><time dateTime={new Date(row.recordedAt).toISOString()}>{new Date(row.recordedAt).toLocaleDateString()}</time></li>)}</ol>
          : <p className="keyboard-history-empty">No keyboard solves yet.</p>}
      </div>
    </Dialog>
  </section>;
}
