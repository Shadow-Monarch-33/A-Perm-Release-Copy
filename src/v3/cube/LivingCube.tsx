import { useEffect, useState } from "react";
import { Box, Grid2x2 } from "lucide-react";
import { getPuzzle, type EventId } from "../../core/events";
import { ScramblePreview } from "../../components/ScramblePreview";
import { TactileCube3D } from "./TactileCube3D";
import type { StagePresetId } from "./stagePresets";
import { Puzzle3DScramble, previewPuzzle3D } from "./Puzzle3DScramble";
import { ClockScramble } from "./ClockScramble";
import "./puzzleScramblePreview.css";

const spaciousPreviewQuery = "(min-width: 1120px) and (min-height: 690px)";
const largeNetEvents = new Set<EventId>(["444", "555", "666", "777", "444bf", "555bf"]);

export function LivingCube({
  eventId = "333",
  scramble = "",
  stagePreset = "solved",
  snapSolvedSerial = 0,
  suspended = false,
  compact = false,
  onModeToggle,
  showModeToggle = false,
  mobilePreviewOpen = true,
  ariaLabel,
}: {
  eventId?: EventId;
  scramble?: string;
  stagePreset?: StagePresetId;
  snapSolvedSerial?: number;
  suspended?: boolean;
  compact?: boolean;
  showModeToggle?: boolean;
  onModeToggle?: (event: { detail: number }) => void;
  mobilePreviewOpen?: boolean;
  ariaLabel?: string;
}) {
  const supportsTactile3D = eventId === "333" || eventId === "333oh";
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 767px)").matches
      : false,
  );
  const [isSpacious, setIsSpacious] = useState(() =>
    typeof window !== "undefined" && window.matchMedia(spaciousPreviewQuery).matches,
  );
  useEffect(() => {
    if (!compact) return;
    const media = window.matchMedia(spaciousPreviewQuery);
    const sync = () => setIsSpacious(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [compact]);
  const [choices, setChoices] = useState<Partial<Record<EventId, boolean>>>({});
  const [unavailable3D, setUnavailable3D] = useState<Partial<Record<EventId, boolean>>>({});
  const other3DPuzzle = previewPuzzle3D[eventId as keyof typeof previewPuzzle3D];

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsMobileViewport(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // A closed mobile preview has no layout box for a WebGL canvas.
  if (suspended || (isMobileViewport && !mobilePreviewOpen)) return null;

  const isClock = eventId === "clock";
  const canToggle = supportsTactile3D || Boolean(other3DPuzzle) || isClock;
  const failed3D = Boolean(unavailable3D[eventId]);
  const wants3D = choices[eventId] ?? !isClock;
  const render3D = canToggle && wants3D && !failed3D;
  const renderTactile = supportsTactile3D && render3D;
  const renderOther3D = other3DPuzzle && render3D;
  const renderClock3D = isClock && render3D;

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
          size={compact ? (isSpacious ? 139 : 112) : isMobileViewport ? 120 : 156}
          ariaLabel={ariaLabel}
        />
      ) : renderOther3D ? (
        <Puzzle3DScramble
          key={eventId}
          puzzle={other3DPuzzle}
          name={getPuzzle(eventId).name}
          scramble={scramble}
          onUnavailable={() => setUnavailable3D((prev) => ({ ...prev, [eventId]: true }))}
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

      {Boolean(scramble) && failed3D && <span className="v3-puzzle-scramble-status" role="status">3D unavailable. Showing 2D.</span>}
      {showModeToggle && canToggle && Boolean(scramble) && (
        <button
          type="button"
          className="v3-cube-toggle"
          onClick={(event) => {
            setChoices((prev) => ({ ...prev, [eventId]: !render3D }));
            if (failed3D) setUnavailable3D((prev) => ({ ...prev, [eventId]: false }));
            onModeToggle?.(event);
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
