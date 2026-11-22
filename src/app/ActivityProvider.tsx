import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ActivityKind = "timer" | "room" | "unsaved";

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  label: string;
}

export interface ActivityStateSummary {
  entries: readonly ActivityEntry[];
  hasActiveTimer: boolean;
  hasGuardedActivity: boolean;
  isLocked: boolean;
  activeReason: string | null;
}

export function reduceActivityMap(
  current: ReadonlyMap<string, ActivityEntry>,
  action:
    | { type: "set"; entry: ActivityEntry }
    | { type: "clear"; id: string },
): Map<string, ActivityEntry> {
  if (action.type === "clear") {
    if (!current.has(action.id)) {
      return current instanceof Map ? current : new Map(current);
    }
    const next = new Map(current);
    next.delete(action.id);
    return next;
  }
  const existing = current.get(action.entry.id);
  if (
    existing &&
    existing.kind === action.entry.kind &&
    existing.label === action.entry.label
  ) {
    return current instanceof Map ? current : new Map(current);
  }
  const next = new Map(current);
  next.set(action.entry.id, action.entry);
  return next;
}

export function summarizeActivities(
  entriesMap: ReadonlyMap<string, ActivityEntry>,
): ActivityStateSummary {
  const entries = Array.from(entriesMap.values());
  const timerEntry = entries.find((entry) => entry.kind === "timer");
  const roomEntry = entries.find((entry) => entry.kind === "room");
  const guardedEntry = timerEntry ?? roomEntry ?? null;

  return {
    entries,
    hasActiveTimer: Boolean(timerEntry),
    hasGuardedActivity: Boolean(guardedEntry),
    isLocked: Boolean(timerEntry),
    activeReason: guardedEntry?.label ?? null,
  };
}

export interface ActivityContextValue extends ActivityStateSummary {
  setActivity: (id: string, kind: ActivityKind, label: string) => void;
  clearActivity: (id: string) => void;
}

const ActivityContext = createContext<ActivityContextValue | null>(null);

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [entriesMap, setEntriesMap] = useState<Map<string, ActivityEntry>>(
    () => new Map(),
  );

  const setActivity = useCallback(
    (id: string, kind: ActivityKind, label: string) => {
      setEntriesMap((prev) =>
        reduceActivityMap(prev, { type: "set", entry: { id, kind, label } }),
      );
    },
    [],
  );

  const clearActivity = useCallback((id: string) => {
    setEntriesMap((prev) => {
      if (!prev.has(id)) return prev;
      return reduceActivityMap(prev, { type: "clear", id });
    });
  }, []);

  const summary = useMemo(
    () => summarizeActivities(entriesMap),
    [entriesMap],
  );

  const value = useMemo<ActivityContextValue>(
    () => ({
      ...summary,
      setActivity,
      clearActivity,
    }),
    [summary, setActivity, clearActivity],
  );

  return (
    <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>
  );
}

export function useActivity(): ActivityContextValue {
  const ctx = useContext(ActivityContext);
  if (!ctx) {
    throw new Error("useActivity must be used within ActivityProvider");
  }
  return ctx;
}

export function useOptionalActivity(): ActivityContextValue | null {
  return useContext(ActivityContext);
}

export function useSyncActivity(
  id: string,
  active: boolean,
  kind: ActivityKind,
  label: string,
): void {
  const activity = useOptionalActivity();
  const setActivity = activity?.setActivity;
  const clearActivity = activity?.clearActivity;
  const clearRef = useRef(clearActivity);
  clearRef.current = clearActivity;

  useEffect(() => {
    if (!setActivity || !clearActivity) return;
    if (active) {
      setActivity(id, kind, label);
    } else {
      clearActivity(id);
    }
  }, [setActivity, clearActivity, id, active, kind, label]);

  useEffect(() => {
    return () => {
      clearRef.current?.(id);
    };
  }, [id]);
}
