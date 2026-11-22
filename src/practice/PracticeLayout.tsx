import type { ReactNode } from "react";
import type { PracticeRouteMode } from "../app/routePaths";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { Tabs, type TabOption } from "../components/ui/Tabs";

const PRACTICE_MODE_ITEMS: readonly TabOption<PracticeRouteMode>[] = [
  { id: "recognition", label: "Recognition" },
  { id: "recall", label: "Algorithm Recall" },
  { id: "execution", label: "Execution" },
];

const MODE_SUBTITLES: Record<PracticeRouteMode, string> = {
  recognition:
    "Objective visual case identification under timed response measurement.",
  recall:
    "Self-assessed algorithm memory drills — reveal and grade your recall separately from speed.",
  execution:
    "Self-timed execution drills with case setup, verification, and per-variant history.",
};

export function PracticeLayout({
  mode,
  onSelectMode,
  showFrameHeader = true,
  disabled = false,
  children,
}: {
  mode: PracticeRouteMode;
  onSelectMode: (mode: PracticeRouteMode) => void;
  showFrameHeader?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="practice-frame">
      {showFrameHeader && (
        <>
          <ScreenHeader
            title="Practice"
            subtitle={MODE_SUBTITLES[mode]}
          />
          <div className="practice-mode-tabs">
            <Tabs
              ariaLabel="Practice workspace tabs"
              idPrefix="practice-mode"
              items={PRACTICE_MODE_ITEMS.map((item) => ({
                ...item,
                disabled: disabled && item.id !== mode,
              }))}
              value={mode}
              onChange={onSelectMode}
            />
          </div>
        </>
      )}
      {children}
    </div>
  );
}
