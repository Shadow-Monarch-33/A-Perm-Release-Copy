import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { useEffect, useRef, useState } from "react";
import type { TwistyPlayer, TwistyPlayerConfig } from "cubing/twisty";
import { cfopPalette } from "../colors";
import type { AlgorithmVariant } from "../types";
export default function CubeViewer({
  variant,
  visible,
  revealOnMount = false,
  completionLabel = "Solved · replay to watch again",
  stickeringMask,
  maskBlack = false,
  cameraLongitude = 35,
}: {
  variant: AlgorithmVariant;
  visible: boolean;
  revealOnMount?: boolean;
  completionLabel?: string;
  stickeringMask?: TwistyPlayerConfig["experimentalStickeringMaskOrbits"];
  maskBlack?: boolean;
  cameraLongitude?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);
  const [status, setStatus] = useState("Loading cube…");
  const [error, setError] = useState(false);
  const [speed, setSpeed] = useState("1");
  useEffect(() => {
    let disposed = false;
    let unsubscribe = () => {};
    let palette: ReturnType<typeof cfopPalette> | undefined;
    setStatus("Loading cube…");
    setError(false);
    // The SDK initializes on intersection; reveal an explicitly requested offscreen player first.
    if (revealOnMount) container.current?.scrollIntoView({ block: "center", behavior: "instant" });
    import("cubing/twisty")
      .then(async ({ TwistyPlayer }) => {
        if (disposed) return;
        const cube = new TwistyPlayer({
          puzzle: "3x3x3",
          alg: variant.notation,
          experimentalSetupAlg: variant.setup,
          experimentalStickeringMaskOrbits: stickeringMask,
          background: "none",
          controlPanel: "none",
          hintFacelets: "none",
          viewerLink: "none",
          experimentalDragInput: "auto",
          experimentalMovePressInput: "none",
          cameraLatitude: 35,
          cameraLongitude,
        });
        cube.setAttribute(
          "aria-label",
          "Interactive 3×3 cube. Yellow up, white down, green front, red right. Drag to rotate the view.",
        );
        cube.style.visibility = "hidden";
        player.current = cube;
        container.current?.replaceChildren(cube);
        await cube.experimentalModel.currentPattern.get();
        if (disposed) return;
        const puzzle = await cube.experimentalCurrentThreeJSPuzzleObject(() => {
          if (!disposed) palette?.update();
        });
        if (disposed) return;
        palette = cfopPalette(puzzle, {
          maskBlack: Boolean(stickeringMask || maskBlack),
        });
        await Promise.race([
          Promise.all(
            Array.from(
              await cube.experimentalCurrentVantages(),
              (vantage) =>
                new Promise<void>((resolve) => {
                  vantage.experimentalNextRenderFinishedCallback(resolve);
                  vantage.scheduleRender();
                }),
            ),
          ),
          new Promise((resolve) => setTimeout(resolve, 500)),
        ]);
        if (disposed) return;
        cube.style.visibility = "";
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
                  ? completionLabel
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
      palette?.dispose();
      player.current?.pause();
      player.current?.remove();
      player.current = null;
    };
  }, [variant, completionLabel, revealOnMount, stickeringMask, maskBlack, cameraLongitude]);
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
          <ChoiceSelect
            aria-label="Playback speed"
            value={speed}
            onValueChange={(value) => {
              setSpeed(value);
              if (player.current)
                player.current.tempoScale = Number(value);
            }}
          >
            <ChoiceOption value="0.5">0.5×</ChoiceOption>
            <ChoiceOption value="1">1×</ChoiceOption>
            <ChoiceOption value="2">2×</ChoiceOption>
          </ChoiceSelect>
        </label>
      </div>
    </section>
  );
}
