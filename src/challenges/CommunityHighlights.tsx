import { useState } from "react";
import { Settings2 } from "lucide-react";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { isValidCubingHandle } from "../core/pseudonym";
import type { Preferences } from "../data/preferences";
import { CommunityFeed } from "./CommunityFeed";
import type { PublicSolve } from "./communityApi";
import "./challenges.css";

export default function CommunityHighlights({
  preferences,
  visible,
  onOpenSettings,
  onLaunchGhostRace,
}: {
  preferences: Preferences;
  visible: boolean;
  onOpenSettings?: () => void;
  onLaunchGhostRace: (solve: PublicSolve) => void;
}) {
  const [error, setError] = useState("");

  return (
    <section
      className="challenges-page community-page"
      data-timer-shortcuts="off"
    >
      <header className="challenges-header">
        <ScreenHeader
          title="Community Highlights"
          subtitle="Browse shared guest solves, filter by event or highlight type, manage your own shared solves, or launch any solve as a Ghost Race."
          actions={
            onOpenSettings ? (
              <button
                type="button"
                className={`challenges-link-toggle community-sharing-btn ${preferences.sharePublicSolves ? "is-on" : ""}`}
                onClick={onOpenSettings}
              >
                <Settings2 size={15} aria-hidden="true" />
                <span>
                  {preferences.sharePublicSolves
                    ? `Sharing as ${isValidCubingHandle(preferences.publicDisplayName) ? preferences.publicDisplayName : "Generated handle"}`
                    : "Public sharing: Off"}
                </span>
              </button>
            ) : undefined
          }
        />
      </header>

      {error && (
        <p role="alert" className="challenges-alert">
          {error}
        </p>
      )}

      <CommunityFeed
        visible={visible}
        onRaceSolve={onLaunchGhostRace}
        onError={setError}
        ariaLabel="Community Highlights feed"
      />
    </section>
  );
}
