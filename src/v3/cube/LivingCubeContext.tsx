import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { V3Mode } from "../../app/routePaths";
import type { EventId } from "../../core/events";
import { useActivity } from "../../app/ActivityProvider";
import type { StagePresetId } from "./stagePresets";

export interface CubeIntent {
  mode: V3Mode;
  eventId: EventId;
  scramble?: string;
  stagePreset?: StagePresetId;
  snapSolvedSerial?: number;
  ariaLabel?: string;
}

interface LivingCubeContextValue {
  intent: CubeIntent;
  suspended: boolean;
  setIntent: (next: CubeIntent) => void;
}

const DEFAULT_INTENT: CubeIntent = {
  mode: "solve",
  eventId: "333",
  stagePreset: "solved",
};

const LivingCubeContext = createContext<LivingCubeContextValue>({
  intent: DEFAULT_INTENT,
  suspended: false,
  setIntent: () => {},
});

export function LivingCubeProvider({ children }: { children: ReactNode }) {
  const activity = useActivity();
  const [intent, setIntent] = useState<CubeIntent>(DEFAULT_INTENT);

  const value = useMemo<LivingCubeContextValue>(
    () => ({
      intent,
      suspended: activity.hasActiveTimer,
      setIntent,
    }),
    [intent, activity.hasActiveTimer],
  );

  return (
    <LivingCubeContext.Provider value={value}>
      {children}
    </LivingCubeContext.Provider>
  );
}

export function useLivingCube() {
  return useContext(LivingCubeContext);
}
