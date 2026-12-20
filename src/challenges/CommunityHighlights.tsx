import { communitySharingLabel } from "../community/usernameOptIn";
import { useState } from "react";
import { Settings2 } from "lucide-react";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import type { Preferences } from "../data/preferences";
import { CommunityFeed } from "./CommunityFeed";
import type { PublicSolve } from "./communityApi";
import "./challenges.css";

export default function CommunityHighlights({
  preferences,
  communityUsername,
  visible,
  onOpenSettings,
  onLaunchGhostRace,
}: {
  preferences: Preferences;
  communityUsername?: string;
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
          actions={
            onOpenSettings ? (
              <button
                type="button"
                className={`challenges-link-toggle community-sharing-btn ${preferences.sharePublicSolves ? "is-on" : ""}`}
                onClick={onOpenSettings}
              >
                <Settings2 size={15} aria-hidden="true" />
                <span>
                  {communitySharingLabel(preferences, communityUsername)}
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
