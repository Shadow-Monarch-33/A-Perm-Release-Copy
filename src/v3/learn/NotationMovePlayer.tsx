import { useEffect, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { TactileCube3D } from "../cube/TactileCube3D";
import type { NotationMove } from "./notation";
import "./stageCubePreview.css";

const QUARTER_MS = 900;
const HALF_MS = 1400;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A solved 3D cube that performs one move as soon as it opens.
 * Remount it (key={move}) to play a different move.
 */
export function NotationMovePlayer({
  item,
  onClose,
}: {
  item: NotationMove;
  onClose: () => void;
}) {
  const { move, meaning } = item;
  // 0 → 1 while turning; 1 means the move is done and baked into the stickers.
  const [progress, setProgress] = useState(() => (prefersReducedMotion() ? 1 : 0));
  const [replays, setReplays] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setProgress(1);
      return;
    }
    setProgress(0);
    const duration = move.endsWith("2") ? HALF_MS : QUARTER_MS;
    let raf = 0;
    let start: number | null = null;
    // Short pause so the solved cube is visible before it turns.
    const delay = window.setTimeout(() => {
      const frame = (timestamp: number) => {
        start ??= timestamp;
        const next = Math.min(1, (timestamp - start) / duration);
        setProgress(next);
        if (next < 1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }, 350);
    return () => {
      window.clearTimeout(delay);
      cancelAnimationFrame(raf);
    };
  }, [move, replays]);

  const done = progress >= 1;

  return (
    <aside
      className="v3-notation-player"
      aria-label={`${move} on a 3D cube`}
      data-testid="v3-notation-player"
      data-move={move}
    >
      <div className="v3-notation-player-head">
        <div>
          <strong className="v3-notation-player-move">{move}</strong>
          <span className="v3-notation-player-meaning">{meaning}</span>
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

      <div className="v3-notation-player-cube">
        <TactileCube3D
          stagePreset="solved"
          setupAlg={done ? move : undefined}
          size={150}
          learnStyle
          testId="v3-notation-cube"
          ariaLabel={`3D cube doing ${move}. Drag to look around.`}
          turn={!done && progress > 0 ? { move, progress } : undefined}
        />
      </div>

      <div className="v3-notation-player-foot">
        <span role="status" className="v3-notation-player-status">
          {done ? "Done · drag the cube to look around" : `Doing ${move}…`}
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
