import { TactileCube3D } from "../cube/TactileCube3D";
import type { StagePresetId } from "../cube/stagePresets";
import "./learnCubeThumbnail.css";

export function LearnCubeThumbnail({ preset, setup, size, label, frontRight }: {
  preset: StagePresetId;
  setup?: string;
  size: number;
  label?: string;
  frontRight?: boolean;
}) {
  return (
    <span className="v3-learn-cube-preview" data-slot={frontRight ? "fr" : undefined} aria-hidden={label ? undefined : true}>
      <TactileCube3D
        stagePreset={preset}
        setupAlg={setup}
        size={size}
        interactive={false}
        learnStyle
        ariaLabel={label}
        testId="v3-learn-preview-cube"
      />
    </span>
  );
}
