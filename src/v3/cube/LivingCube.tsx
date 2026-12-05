import { useEffect, useState } from "react";
import { Box, Grid2x2 } from "lucide-react";
import { getPuzzle, type EventId } from "../../core/events";
import { ScramblePreview } from "../../components/ScramblePreview";
import { TactileCube3D } from "./TactileCube3D";
import type { StagePresetId } from "./stagePresets";
import { Puzzle3DScramble, previewPuzzle3D } from "./Puzzle3DScramble";
import { ClockScramble } from "./ClockScramble";
import "./puzzleScramblePreview.css";

const largeNetEvents = new Set<EventId>(["444", "555", "666", "777", "444bf", "555bf"]);

export function LivingCube({
  eventId = "333",
  scramble = "",
  stagePreset = "solved",
  snapSolvedSerial = 0,
  suspended = false,
  compact = false,
  showModeToggle = false,
  ariaLabel,
}: {
  eventId?: EventId;
  scramble?: string;
  stagePreset?: StagePresetId;
  snapSolvedSerial?: number;
  suspended?: boolean;
  compact?: boolean;
  showModeToggle?: boolean;
  ariaLabel?: string;
}) {
  const supportsTactile3D = eventId === "333" || eventId === "333oh";
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 767px)").matches
      : false,
  );
  const [prefer2D, setPrefer2D] = useState(false);
  const [selected3D, setSelected3D] = useState<EventId | null>(null);
  const [unavailable3D, setUnavailable3D] = useState<EventId | null>(null);
  const other3DPuzzle = previewPuzzle3D[eventId as keyof typeof previewPuzzle3D];

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsMobileViewport(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (suspended) {
    return null;
  }

  const renderTactile = supportsTactile3D && !prefer2D && (!isMobileViewport || !scramble);
  const renderOther3D = other3DPuzzle && selected3D === eventId && unavailable3D !== eventId;
  const isClock = eventId === "clock";
  const renderClock3D = isClock && selected3D === eventId;
  const render3D = Boolean(renderTactile || renderOther3D || renderClock3D);
  const canToggle = supportsTactile3D ? !isMobileViewport : Boolean(other3DPuzzle || isClock);

  return (
    <div
      className={`v3-living-cube ${compact ? "is-compact" : ""}`}
      data-testid="v3-living-cube"
    >
      {!scramble ? (
        <div className="v3-living-cube-2d" aria-hidden="true" />
      ) : isClock ? (
        <ClockScramble scramble={scramble} interactive={renderClock3D} />
      ) : renderTactile ? (
        <TactileCube3D
          scramble={scramble || undefined}
          whiteTop
          stagePreset={stagePreset}
          snapSolvedSerial={snapSolvedSerial}
          suspended={suspended}
          size={compact ? 112 : isMobileViewport ? 120 : 156}
          ariaLabel={ariaLabel}
        />
      ) : renderOther3D ? (
        <Puzzle3DScramble
          key={eventId}
          puzzle={other3DPuzzle}
          name={getPuzzle(eventId).name}
          scramble={scramble}
          onUnavailable={() => setUnavailable3D(eventId)}
        />
      ) : (
        <div className="v3-living-cube-2d" data-large-net={largeNetEvents.has(eventId) || undefined}>
          <ScramblePreview
            scramble={scramble}
            whiteTop
            eventId={eventId}
            separatedFaces={compact}
          />
        </div>
      )}

      {Boolean(scramble) && unavailable3D === eventId && <span className="v3-puzzle-scramble-status" role="status">3D unavailable. Showing 2D.</span>}
      {showModeToggle && canToggle && Boolean(scramble) && (
        <button
          type="button"
          className="v3-cube-toggle"
          onClick={() => {
            if (supportsTactile3D) setPrefer2D((v) => !v);
            else {
              setUnavailable3D(null);
              setSelected3D(render3D ? null : eventId);
            }
          }}
          aria-label={render3D ? (isClock ? "Switch to Clock 2D preview" : "Switch to flat 2D net") : supportsTactile3D ? "Switch to interactive 3D cube" : "Switch to interactive 3D puzzle"}
        >
          {render3D ? <Grid2x2 size={13} /> : <Box size={13} />}
          <span>{render3D ? (isClock ? "2D Preview" : "2D Net") : supportsTactile3D ? "3D Cube" : "3D Preview"}</span>
        </button>
      )}
    </div>
  );
}
