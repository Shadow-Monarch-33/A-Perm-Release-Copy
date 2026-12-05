import { useEffect, useState } from "react";
import { Box, Grid2x2 } from "lucide-react";
import type { EventId } from "../../core/events";
import { ScramblePreview } from "../../components/ScramblePreview";
import { TactileCube3D } from "./TactileCube3D";
import type { StagePresetId } from "./stagePresets";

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

  // On mobile or side-events use lightweight verified 2D SVG unless user switches
  const render3D =
    supportsTactile3D && !prefer2D && (!isMobileViewport || Boolean(!scramble));

  return (
    <div
      className={`v3-living-cube ${compact ? "is-compact" : ""}`}
      data-testid="v3-living-cube"
    >
      {render3D ? (
        <TactileCube3D
          scramble={scramble || undefined}
          whiteTop
          stagePreset={stagePreset}
          snapSolvedSerial={snapSolvedSerial}
          suspended={suspended}
          size={compact ? 112 : isMobileViewport ? 120 : 156}
          ariaLabel={ariaLabel}
        />
      ) : (
        <div className="v3-living-cube-2d">
          <ScramblePreview
            scramble={scramble}
            whiteTop
            eventId={eventId}
            separatedFaces={compact}
          />
        </div>
      )}

      {showModeToggle && supportsTactile3D && !isMobileViewport && (
        <button
          type="button"
          className="v3-cube-toggle"
          onClick={() => setPrefer2D((v) => !v)}
          aria-label={prefer2D ? "Switch to interactive 3D cube" : "Switch to flat 2D net"}
        >
          {prefer2D ? <Box size={13} /> : <Grid2x2 size={13} />}
          <span>{prefer2D ? "3D Cube" : "2D Net"}</span>
        </button>
      )}
    </div>
  );
}
