import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alg, Move } from "cubing/alg";
import { Pause, Play, RotateCcw } from "lucide-react";
import { MaskedCubeNet2D } from "../cube/MaskedCubeNet2D";
import { TactileCube3D } from "../cube/TactileCube3D";
import { resolveStageSetup, stageTurnLayout, type StagePresetId } from "../cube/stagePresets";

import "./stageCubePreview.css";

const MOVE_MS = 1000;

function playableMoves(alg: string | undefined): string[] {
  if (!alg) return [];
  try {
    const moves = [...new Alg(alg).expand().childAlgNodes()]
      .filter((node) => node instanceof Move)
      .map((move) => move.toString());
    return moves.every((move) => stageTurnLayout(move) !== null) ? moves : [];
  } catch {
    return [];
  }
}

export function StageCubePreview({
  title,
  preset,
  setup,
  alg,
  viewMode,
  onViewMode,
  startDiagram,
}: {
  title: string;
  preset: StagePresetId;
  setup?: string;
  alg?: string;
  viewMode: "3d" | "2d";
  onViewMode: (view: "3d" | "2d") => void;
  startDiagram?: ReactNode;
}) {
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const positionRef = useRef(0);
  const moves = useMemo(() => playableMoves(alg), [alg]);
  const startSetup = useMemo(() => {
    if (!setup) return setup;
    const expanded = playableMoves(setup);
    return expanded.length ? expanded.join(" ") : setup;
  }, [setup]);
  const length = moves.length;
  const completed = Math.floor(position);
  const finished = length > 0 && completed === length;
  const progress = position - completed;
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last: number | null = null;
    const frame = (timestamp: number) => {
      // Don't jump turns if the browser throttles a background tab.
      const delta = last === null ? 0 : Math.min(timestamp - last, 48);
      last = timestamp;
      const next = Math.min(length, positionRef.current + delta / MOVE_MS);
      positionRef.current = next;
      setPosition(next);
      if (next === length) setPlaying(false);
      else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, length]);

  const setupAtStep = useMemo(
    () => completed === 0
      ? startSetup
      : [resolveStageSetup(preset, startSetup), ...moves.slice(0, completed)].filter(Boolean).join(" "),
    [completed, moves, preset, startSetup],
  );
  const current = moves[completed];

  function restart() {
    positionRef.current = 0;
    setPosition(0);
  }

  return (
    <div className="v3-method-cube-panel" data-testid="v3-stage-player">
      <div className="v3-stage-view-toggle" role="group" aria-label="Cube preview format">
        {(["3d", "2d"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            className={`v3-stage-view-btn ${viewMode === mode ? "is-active" : ""}`}
            data-testid={`v3-stage-view-${mode}`}
            aria-pressed={viewMode === mode}
            onClick={() => {
              if (mode === "2d") setPlaying(false);
              onViewMode(mode);
            }}
          >{mode === "3d" ? "3D Cube" : startDiagram ? "2D View" : "2D Net"}</button>
        ))}
      </div>
      <div className="v3-stage-cube-viewport">
        <div className="v3-stage-cube-format" hidden={viewMode !== "3d"}>
          <TactileCube3D
            stagePreset={preset}
            setupAlg={setupAtStep}
            size={156}
            ariaLabel={`${title} 3D cube stage. Drag to inspect.`}
            learnStyle
            turn={viewMode === "3d" && !reducedMotion && progress > 0 && current
              ? { move: current, progress }
              : undefined}
          />
        </div>
        {viewMode === "2d" && (
          <div className="v3-stage-cube-format">
            {startDiagram ?? <MaskedCubeNet2D stagePreset={preset} setupAlg={startSetup} size={168} ariaLabel={`${title} 2D net`} />}
          </div>
        )}
      </div>

      {length > 0 && (
        <div className="v3-stage-play-slot">
          {viewMode === "3d" && (<>
            <div className="v3-stage-play-controls">
              <button type="button" className="v3-btn-secondary" data-testid="v3-stage-play-3d" onClick={() => {
                if (finished) restart();
                setPlaying(!playing);
              }}>
                {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                <span>{playing ? "Pause" : finished ? "Replay moves" : position > 0 ? "Resume" : "Play moves"}</span>
              </button>
              <button type="button" className="v3-btn-secondary" aria-label="Reset moves" disabled={position === 0 && !playing} onClick={() => {
                setPlaying(false);
                restart();
              }}><RotateCcw size={14} aria-hidden="true" /></button>
            </div>
            <div className="v3-stage-play-progress v3-mono" data-testid="v3-stage-move-progress" data-completed={completed} data-total={length} aria-hidden="true">
              {position === 0 ? `${length} moves` : finished ? `${length} / ${length}` : `${completed + 1} / ${length} · ${current}`}
            </div>
            <span className="sr-only" role="status">{finished ? "Playback complete. Replay to watch again." : ""}</span>
          </>)}
        </div>
      )}
    </div>
  );
}
