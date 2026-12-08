import { useEffect, useRef, useState } from "react";
import type { TwistyPlayer, TwistyPlayerConfig } from "cubing/twisty";
import type { EventId } from "../../core/events";

// cubing.js 0.63 renders Clock and Square-1 in 2D regardless of the
// visualization request. The 3×3 / OH paths retain the existing A Perm cube.
export const previewPuzzle3D = {
  "222": "2x2x2", "444": "4x4x4", "555": "5x5x5", "666": "6x6x6", "777": "7x7x7",
  "333bf": "3x3x3", "444bf": "4x4x4", "555bf": "5x5x5",
  minx: "megaminx", pyram: "pyraminx", skewb: "skewb", fto: "fto",
} satisfies Partial<Record<EventId, TwistyPlayerConfig["puzzle"]>>;

type Scramble3DPuzzle = (typeof previewPuzzle3D)[keyof typeof previewPuzzle3D];

function viewingPreset(puzzle: Scramble3DPuzzle): Pick<
  TwistyPlayerConfig,
  "cameraLatitude" | "cameraLongitude" | "cameraDistance" | "experimentalFaceletScale"
> {
  // Match the Solve cube's top/front/side view. Non-cubes need a smaller yaw
  // and their own framing to show depth without cutting off tips or corners.
  switch (puzzle) {
    case "pyraminx":
      return { cameraLatitude: 20, cameraLongitude: 48, cameraDistance: 5.77, experimentalFaceletScale: 0.91 };
    case "skewb":
      // Show the green reference face to the left of the front corner.
      return { cameraLatitude: 25, cameraLongitude: 45, cameraDistance: 6.08, experimentalFaceletScale: 0.88 };
    case "megaminx":
      return { cameraLatitude: 27, cameraLongitude: 17, cameraDistance: 6.55, experimentalFaceletScale: 0.9 };
    case "fto":
      return { cameraLatitude: 28, cameraLongitude: 20, cameraDistance: 5.98, experimentalFaceletScale: 0.9 };
    default:
      return { cameraLatitude: 25, cameraLongitude: 34, cameraDistance: 6.08, experimentalFaceletScale: 0.88 };
  }
}

export function Puzzle3DScramble({ puzzle, name, scramble, onUnavailable }: {
  puzzle: Scramble3DPuzzle;
  name: string;
  scramble: string;
  onUnavailable: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);
  const latest = useRef({ scramble, onUnavailable });
  latest.current = { scramble, onUnavailable };
  const [sceneReady, setSceneReady] = useState(false);
  const [positionedScramble, setPositionedScramble] = useState<string | null>(null);
  const ready = sceneReady && Boolean(scramble) && positionedScramble === scramble;

  useEffect(() => {
    let stopped = false;
    let canvas: HTMLCanvasElement | undefined;
    const onFailure = () => {
      if (stopped) return;
      stopped = true;
      latest.current.onUnavailable();
    };
    const hostElement = host.current;
    if (!hostElement || !window.WebGL2RenderingContext) {
      onFailure();
      return;
    }

    const timeout = window.setTimeout(onFailure, 7000);
    void import("cubing/twisty").then(async ({ TwistyPlayer }) => {
      if (stopped) return;
      const next = new TwistyPlayer({
        puzzle,
        experimentalSetupAlg: latest.current.scramble,
        experimentalSetupAnchor: "start",
        visualization: "3D",
        background: "none",
        backView: "none",
        controlPanel: "none",
        viewerLink: "none",
        hintFacelets: "none",
        experimentalInitialHintFaceletsAnimation: "none",
        experimentalDragInput: "auto",
        experimentalMovePressInput: "none",
        ...viewingPreset(puzzle),
      });
      // The built-in puzzle-change flash starts at 25% opacity. Disable it
      // before insertion so the first visible frame is the actual sticker colors.
      next.experimentalSetFlashLevel("none");
      next.setAttribute("role", "img");
      next.setAttribute("aria-label", `Interactive ${name} scramble preview. Drag to rotate.`);
      player.current = next;
      hostElement.replaceChildren(next);

      // In the pinned SDK a scene object can exist before a canvas is ready.
      // Keep the whole player invisible until it is a positioned 3D preview.
      await Promise.all([
        next.experimentalModel.currentPattern.get(),
        next.experimentalCurrentThreeJSPuzzleObject(),
      ]);
      if (stopped) return;
      [canvas] = await next.experimentalCurrentCanvases();
      if (stopped) return;
      if (!canvas?.width || !canvas.height) throw new Error("Preview canvas did not initialize");
      // The SDK also fades the WebGL canvas independently of its player flash.
      // Cancel just this mount animation; do not dim or recolor the sticker data.
      for (const animation of canvas.getAnimations()) {
        if ("animationName" in animation && animation.animationName === "fade-in") {
          animation.cancel();
        }
      }
      canvas.addEventListener("webglcontextlost", onFailure, { once: true });
      window.clearTimeout(timeout);
      setSceneReady(true);
    }).catch(onFailure);

    return () => {
      stopped = true;
      window.clearTimeout(timeout);
      canvas?.removeEventListener("webglcontextlost", onFailure);
      player.current?.pause();
      player.current?.remove();
      player.current = null;
    };
  }, [puzzle, name]);

  useEffect(() => {
    const next = player.current;
    if (!sceneReady || !next || !scramble) return;
    let stale = false;
    const timeout = window.setTimeout(() => {
      if (stale) return;
      stale = true;
      latest.current.onUnavailable();
    }, 7000);
    next.experimentalSetupAlg = scramble;
    void next.experimentalModel.currentPattern.get().then((pattern) => {
      if (stale) return;
      const expected = pattern.kpuzzle.defaultPattern().applyAlg(scramble);
      if (!pattern.isIdentical(expected)) throw new Error("Preview is not positioned at the current scramble");
      setPositionedScramble(scramble);
    }).catch(() => {
      if (!stale) latest.current.onUnavailable();
    }).finally(() => window.clearTimeout(timeout));
    return () => { stale = true; window.clearTimeout(timeout); };
  }, [scramble, sceneReady]);

  return (
    <div className="v3-puzzle-scramble-3d" data-testid="v3-puzzle-scramble-3d" data-ready={ready}>
      <div ref={host} className="v3-puzzle-scramble-player" inert={!ready} />
      {!ready && <span role="status">Loading preview…</span>}
    </div>
  );
}
