import { Component, useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { Preferences } from "../data/preferences";
import type { Solve } from "../data/solves";

export interface ChallengesProps {
  preferences: Preferences;
  solves: Solve[];
  visible: boolean;
  onActive: (active: boolean) => void;
  onOpenSettings?: () => void;
  embeddedInRace?: boolean;
  onOpenWorkspace?: () => void;
  incomingShareHash?: string | null;
  onConsumeShareHash?: () => void;
}

class ChallengesErrorBoundary extends Component<
  { children: ReactNode; onRetry: () => void },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("Challenges render error:", error);
  }

  render() {
    if (this.state.error) {
      return (
        <section className="challenges-page" role="alert">
          <div className="challenges-alert">
            <span>
              Challenges encountered a problem: {this.state.error.message || "Unknown error"}
            </span>
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null });
                this.props.onRetry();
              }}
            >
              Retry
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

export function ChallengesLoader(props: ChallengesProps) {
  const [Loaded, setLoaded] = useState<ComponentType<ChallengesProps> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(() => {
    let cancelled = false;
    setLoadError(null);
    import("./Challenges")
      .then((mod) => {
        if (!cancelled) {
          setLoaded(() => mod.default);
        }
      })
      .catch((err) => {
        console.error("Failed to load Challenges module:", err);
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Could not load Challenges.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return load();
  }, [load, attempt]);

  if (loadError) {
    return (
      <section className="challenges-page" role="alert">
        <div className="challenges-alert">
          <span>Challenges could not load ({loadError}).</span>
          <button type="button" onClick={() => setAttempt((a) => a + 1)}>
            Retry loading
          </button>
        </div>
      </section>
    );
  }

  if (!Loaded) {
    return (
      <section className="challenges-page">
        <p role="status" className="challenges-status-msg">
          Loading Challenges…
        </p>
      </section>
    );
  }

  return (
    <ChallengesErrorBoundary onRetry={() => setAttempt((a) => a + 1)}>
      <Loaded {...props} />
    </ChallengesErrorBoundary>
  );
}
