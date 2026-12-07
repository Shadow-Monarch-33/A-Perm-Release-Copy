import { useEffect, useRef } from "react";
import type { ScramblePlayback } from "./engine";
import type { TwistyPlayer } from "cubing/twisty";

export function KeyboardCube({ scramble, timeline, playback, onPlaybackFinish, onReady, onError }: {
  scramble: string; timeline: readonly string[]; playback: ScramblePlayback | null;
  onPlaybackFinish: (task: ScramblePlayback) => void; onReady: () => void; onError: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);
  const current = useRef({ scramble, timeline, onPlaybackFinish, onReady, onError });
  current.current = { scramble, timeline, onPlaybackFinish, onReady, onError };
  const applied = useRef<{ scramble: string; count: number; timeline: readonly string[] } | null>(null);
  const reduced = useRef(false);

  useEffect(() => {
    let stopped = false;
    let canvas: HTMLCanvasElement | undefined;
    const onLoss = () => { if (!stopped) { stopped = true; current.current.onError(); } };
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => { reduced.current = media.matches; };
    updateMotion(); media.addEventListener("change", updateMotion);
    const timeout = window.setTimeout(() => { if (!stopped) { stopped = true; current.current.onError(); } }, 10000);
    void import("cubing/twisty").then(async ({ TwistyPlayer }) => {
      if (stopped || !host.current) return;
      const next = new TwistyPlayer({
        puzzle: "3x3x3", visualization: "3D", experimentalDragInput: "auto", experimentalMovePressInput: "none",
        background: "none", controlPanel: "none", viewerLink: "none", hintFacelets: "none", backView: "none",
        // Use csTimer’s front-centered composition within this renderer’s orbit limit.
        cameraLatitude: 35, cameraLongitude: 0, cameraDistance: 5.65, tempoScale: 3.4,
        experimentalSetupAnchor: "start", experimentalSetupAlg: current.current.scramble, alg: current.current.timeline.join(" "),
      });
      next.experimentalSetFlashLevel("none");
      next.style.cssText = "width:100%;height:100%;";
      host.current.replaceChildren(next);
      player.current = next;
      await Promise.all([next.experimentalModel.currentPattern.get(), next.experimentalCurrentThreeJSPuzzleObject()]);
      // The canvas is created before its first resize. A zero-size first frame
      // is normal on a newly mounted route, not a WebGL failure.
      while (!stopped) {
        [canvas] = await next.experimentalCurrentCanvases();
        if (canvas?.width && canvas.height) break;
        await new Promise<void>(resolve => window.setTimeout(resolve, 50));
      }
      if (stopped || !canvas) return;
      canvas.addEventListener("webglcontextlost", onLoss, { once: true });
      window.clearTimeout(timeout);
      next.jumpToEnd({ flash: false });
      applied.current = { scramble: current.current.scramble, count: current.current.timeline.length, timeline: current.current.timeline };
      current.current.onReady();
    }).catch(() => {
      if (!stopped) { stopped = true; window.clearTimeout(timeout); current.current.onError(); }
    });
    return () => {
      stopped = true; window.clearTimeout(timeout); media.removeEventListener("change", updateMotion);
      canvas?.removeEventListener("webglcontextlost", onLoss);
      player.current?.pause(); player.current?.remove(); player.current = null;
    };
  }, []);

  useEffect(() => {
    if (!playback) return;
    const p = player.current;
    if (!p) return;
    let stopped = false, frame = 0;
    applied.current = null;
    p.pause();
    p.cameraLatitude = 35;
    p.cameraLongitude = 0;
    p.cameraDistance = 5.65;
    p.experimentalSetupAlg = "";
    p.alg = playback.animation;
    p.jumpToStart({ flash: false });
    const finish = () => {
      p.jumpToEnd({ flash: false });
      frame = requestAnimationFrame(() => {
        if (!stopped) current.current.onPlaybackFinish(playback);
      });
    };
    void p.experimentalModel.timeRange.get().then(({start, end}) => {
      if (stopped) return;
      if (reduced.current || end <= start) { finish(); return; }
      let first: number | null = null;
      const duration = Math.min(4200, Math.max(2600, playback.animation.split(" ").length * 126));
      const draw = (now: number) => {
        if (stopped) return;
        first ??= now;
        const progress = Math.min(1, (now-first)/duration);
        p.timestamp = (start + (end-start)*progress) as typeof start;
        if (progress === 1 || reduced.current) finish();
        else frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    }).catch(() => { if (!stopped) current.current.onError(); });
    return () => { stopped = true; cancelAnimationFrame(frame); };
  }, [playback]);

  useEffect(() => {
    if (playback) return;
    const frame = window.requestAnimationFrame(() => {
      const p = player.current;
      if (!p) return;
      const prev = applied.current;
      if (prev?.timeline === timeline && prev.scramble === scramble) return;
      if (prev?.scramble === scramble && timeline.length === prev.count + 1 && !reduced.current) {
        p.experimentalAddMove(timeline[timeline.length-1], { cancel: false });
      } else {
        p.experimentalSetupAlg = scramble;
        p.alg = timeline.join(" ");
        p.jumpToEnd({ flash: false });
      }
      applied.current = { scramble, count: timeline.length, timeline };
    });
    return () => window.cancelAnimationFrame(frame);
  }, [playback, scramble, timeline]);
  return <div className="keyboard-cube-viewport" role="img" aria-label="Interactive 3D cube" ref={host} />;
}
