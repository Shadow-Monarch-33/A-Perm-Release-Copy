import { useEffect, useMemo, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { TactileCube3D } from "../cube/TactileCube3D";
import { algMoves } from "./algorithmBasics";
import "./stageCubePreview.css";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A 3D cube that plays an alg (one move or several) as soon as it opens.
 * It starts solved, or from `setup` when given (e.g. to watch an inverse undo an alg).
 * Remount it (key={alg}) to play something else.
 */
export function CubeAlgPlayer({
  title,
  subtitle,
  alg,
  setup,
  onClose,
  quarterMs = 900,
  halfMs = 1400,
  cubeSize = 150,
}: {
  title: string;
  subtitle?: string;
  alg: string;
  /** Moves already done before the alg starts. */
  setup?: string;
  onClose: () => void;
  quarterMs?: number;
  halfMs?: number;
  cubeSize?: number;
}) {
  const moves = useMemo(() => algMoves(alg), [alg]);
  // Index of the move being turned, and how far through it we are (0 → 1).
  // step === moves.length means the whole alg is done.
  const [step, setStep] = useState(() => (prefersReducedMotion() ? moves.length : 0));
  const [progress, setProgress] = useState(0);
  const [replays, setReplays] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setStep(moves.length);
      return;
    }
    setStep(0);
    setProgress(0);
    const durations = moves.map((move) => (move.endsWith("2") ? halfMs : quarterMs));
    let raf = 0;
    let start: number | null = null;
    // Work out the step from the clock, so a slow frame rate never slows the alg down.
    const frame = (timestamp: number) => {
      start ??= timestamp;
      let elapsed = timestamp - start;
      let index = 0;
      while (index < durations.length && elapsed >= durations[index]) {
        elapsed -= durations[index];
        index += 1;
      }
      setStep(index);
      setProgress(index < durations.length ? elapsed / durations[index] : 0);
      if (index < durations.length) raf = requestAnimationFrame(frame);
    };
    // Short pause so the solved cube is visible before it turns.
    const delay = window.setTimeout(() => {
      raf = requestAnimationFrame(frame);
    }, 350);
    return () => {
      window.clearTimeout(delay);
      cancelAnimationFrame(raf);
    };
  }, [moves, replays, quarterMs, halfMs]);

  const done = step >= moves.length;
  const current = moves[step];
  const setupAlg = [setup, ...moves.slice(0, step)].filter(Boolean).join(" ") || undefined;
  const label = moves.length > 1 ? alg : title;

  return (
    <aside
      className="v3-notation-player"
      aria-label={`${title} on a 3D cube`}
      data-testid="v3-cube-alg-player"
      data-alg={alg}
    >
      <div className="v3-notation-player-head">
        <div>
          <strong className="v3-notation-player-move">{title}</strong>
          {subtitle && <span className="v3-notation-player-meaning">{subtitle}</span>}
        </div>
        <button
          type="button"
          className="v3-notation-player-close"
          aria-label="Close 3D cube"
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {moves.length > 1 && (
        <ol className="v3-alg-player-moves" aria-label="Moves">
          {moves.map((move, index) => (
            <li
              key={index}
              className={index === step ? "is-current" : index < step ? "is-done" : undefined}
            >
              {move}
            </li>
          ))}
        </ol>
      )}

      <div className="v3-notation-player-cube">
        <TactileCube3D
          stagePreset="solved"
          setupAlg={setupAlg}
          size={cubeSize}
          learnStyle
          testId="v3-notation-cube"
          ariaLabel={`3D cube doing ${label}. Drag to look around.`}
          turn={!done && progress > 0 ? { move: current, progress } : undefined}
        />
      </div>

      <div className="v3-notation-player-foot">
        <span role="status" className="v3-notation-player-status">
          {done
            ? "Done · drag the cube to look around"
            : moves.length > 1
              ? `Move ${step + 1} of ${moves.length}`
              : `Doing ${current}…`}
        </span>
        <button
          type="button"
          className="v3-link-btn"
          data-testid="v3-notation-replay"
          disabled={!done}
          onClick={() => setReplays((count) => count + 1)}
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>Replay</span>
        </button>
      </div>
    </aside>
  );
}
