import { useEffect, useRef, useState } from "react";
import type { TwistyPlayer } from "cubing/twisty";
import type { AlgorithmVariant } from "../types";
export default function CubeViewer({
  variant,
  visible,
}: {
  variant: AlgorithmVariant;
  visible: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);
  const [status, setStatus] = useState("Loading cube…");
  const [error, setError] = useState(false);
  const [speed, setSpeed] = useState("1");
  useEffect(() => {
    let disposed = false;
    let unsubscribe = () => {};
    setStatus("Loading cube…");
    setError(false);
    import("cubing/twisty")
      .then(async ({ TwistyPlayer }) => {
        if (disposed) return;
        const cube = new TwistyPlayer({
          puzzle: "3x3x3",
          alg: variant.notation,
          experimentalSetupAlg: variant.setup,
          background: "none",
          controlPanel: "none",
          hintFacelets: "none",
          viewerLink: "none",
          experimentalDragInput: "auto",
          experimentalMovePressInput: "none",
          cameraLatitude: 35,
          cameraLongitude: 35,
        });
        cube.setAttribute(
          "aria-label",
          "Interactive 3×3 cube. Drag to rotate the view.",
        );
        player.current = cube;
        container.current?.replaceChildren(cube);
        await cube.experimentalModel.currentPattern.get();
        if (disposed) return;
        const update = (info: {
          playing: boolean;
          atStart: boolean;
          atEnd: boolean;
        }) => {
          if (!disposed)
            setStatus(
              info.playing
                ? "Playing · drag to look around"
                : info.atEnd
                  ? "Solved · replay to watch again"
                  : info.atStart
                    ? "Starting case · drag to look around"
                    : "Paused",
            );
        };
        cube.experimentalModel.coarseTimelineInfo.addFreshListener(update);
        unsubscribe = () =>
          cube.experimentalModel.coarseTimelineInfo.removeFreshListener(update);
      })
      .catch(() => {
        if (!disposed) {
          setError(true);
          setStatus(
            "Cube could not load. The diagram and notation remain available.",
          );
        }
      });
    return () => {
      disposed = true;
      unsubscribe();
      player.current?.pause();
      player.current?.remove();
      player.current = null;
    };
  }, [variant]);
  useEffect(() => {
    if (!visible) player.current?.pause();
  }, [visible]);
  function act(action: "play" | "pause" | "reset" | "replay") {
    const cube = player.current;
    if (!cube) return;
    if (action === "pause") {
      cube.pause();
    } else if (action === "reset") {
      cube.pause();
      cube.jumpToStart({ flash: false });
    } else {
      if (action === "replay") cube.jumpToStart({ flash: false });
      cube.play();
    }
  }
  return (
    <section className="cube-viewer" aria-label="Algorithm playback">
      <div ref={container} className="cube-stage" data-testid="cube-stage" />
      <p className="viewer-status" role="status">
        {status}
      </p>
      <div className="playback-controls">
        <button disabled={error || !player.current} onClick={() => act("play")}>
          Play
        </button>
        <button
          disabled={error || !player.current}
          onClick={() => act("pause")}
        >
          Pause
        </button>
        <button
          disabled={error || !player.current}
          onClick={() => act("reset")}
        >
          Reset
        </button>
        <button
          disabled={error || !player.current}
          onClick={() => act("replay")}
        >
          Replay
        </button>
        <label className="playback-speed">
          Speed
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => {
              setSpeed(e.target.value);
              if (player.current)
                player.current.tempoScale = Number(e.target.value);
            }}
          >
            <option value="0.5">0.5×</option>
            <option value="1">1×</option>
            <option value="2">2×</option>
          </select>
        </label>
      </div>
    </section>
  );
}
