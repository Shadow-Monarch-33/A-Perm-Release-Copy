import { useAccountIdentity } from "../v3/me/accountUsername";
import { getCommunityUsernameConsent, saveCommunityUsernameConsent } from "../community/usernameOptIn";
import { ChoiceOption, ChoiceSelect } from "./ui/ChoiceSelect";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import type { Preferences } from "../data/preferences";
import { createInspectionAudio } from "../core/inspectionAudio";
import {
  generateCubingHandle,
  isValidCubingHandle,
} from "../core/pseudonym";
import { Switch } from "./Switch";
import { Dialog } from "./ui/Dialog";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../input/focus";
import type { LegalSection } from "../app/routePaths";
import { useActivity } from "../app/ActivityProvider";

function BackupToolsUnavailable() {
  const { hasGuardedActivity } = useActivity();
  return (
    <div className="data-transfer">
      <p className="settings-note" role="alert">Backup tools couldn’t load.</p>
      <div className="data-transfer-actions">
        <button
          type="button"
          className="data-transfer-btn"
          disabled={hasGuardedActivity}
          onClick={() => window.location.reload()}
        >
          Refresh A Perm
        </button>
      </div>
    </div>
  );
}

// A tab left open across a release can still request a previous chunk. Keep the
// rest of Settings available and let the user choose when to refresh.
const DataTransfer = lazy(() =>
  import("./DataTransfer").catch(() => ({ default: BackupToolsUnavailable })),
);

export function Settings({
  open,
  close,
  preferences,
  update,
  onDataImported,
  onOpenLegal,
  showInspectionFootnote = true,
  communityAccountId,
}: {
  open: boolean;
  close: () => void;
  preferences: Preferences;
  update: (patch: Partial<Omit<Preferences, "version">>) => void;
  onDataImported?: () => Promise<void> | void;
  onOpenLegal?: (section: LegalSection) => void;
  showInspectionFootnote?: boolean;
  communityAccountId?: string;
}) {
  const coordinator = useOptionalInputCoordinator();
  const pointerCloseRef = useRef(false);
  const legalNavRef = useRef(false);
  const previewAudioRef = useRef<ReturnType<typeof createInspectionAudio> | null>(null);
  const pointerDraggingVolumeRef = useRef(false);
  const pendingVolumePreviewRef = useRef<number | null>(null);
  const p = preferences;
  const usernameOptionEnabled = import.meta.env.VITE_COMMUNITY_USERNAME_SHARING === "true";
  const { identity } = useAccountIdentity(open && usernameOptionEnabled ? communityAccountId ?? null : null);
  const username = identity?.username ?? undefined;
  const [usernameSaveIssue, setUsernameSaveIssue] = useState(false);
  const [, refreshUsernameChoice] = useState(0);
  const usingUsername = !!username && getCommunityUsernameConsent(communityAccountId)?.username === username;
  function saveUsernameChoice(value?: string) {
    if (!communityAccountId) return;
    setUsernameSaveIssue(!saveCommunityUsernameConsent(communityAccountId, value));
    refreshUsernameChoice((previous) => previous + 1);
  }

  useEffect(() => {
    return () => {
      previewAudioRef.current?.dispose();
      previewAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!open || !p.inspectionWarnings || !p.warningSound) {
      previewAudioRef.current?.stopPreview();
    }
  }, [open, p.inspectionWarnings, p.warningSound]);

  function triggerVolumePreview(volume: number) {
    if (!p.inspectionWarnings || !p.warningSound || volume <= 0) {
      previewAudioRef.current?.stopPreview();
      return;
    }
    previewAudioRef.current ??= createInspectionAudio();
    void previewAudioRef.current.preview(volume, 8);
  }
  const [fallbackHandle, setFallbackHandle] = useState(() =>
    isValidCubingHandle(p.publicDisplayName)
      ? p.publicDisplayName
      : generateCubingHandle(),
  );

  useEffect(() => {
    if (isValidCubingHandle(p.publicDisplayName)) {
      setFallbackHandle(p.publicDisplayName);
    }
  }, [p.publicDisplayName]);

  const activeHandle = isValidCubingHandle(p.publicDisplayName)
    ? p.publicDisplayName
    : fallbackHandle;

  return (
    <Dialog
      open={open}
      onClose={close}
      ariaLabelledBy="settings-title"
      className="settings-dialog"
      onRestoreFocus={(_origin, pointerBackdrop) => {
        if (legalNavRef.current) {
          legalNavRef.current = false;
          return true;
        }
        const pointer = pointerCloseRef.current || pointerBackdrop;
        pointerCloseRef.current = false;
        if (pointer) {
          return focusTimerSurface(coordinator);
        }
        return false;
      }}
    >
      <header className="settings-heading">
        <div>
          <h2 id="settings-title">Settings</h2>
        </div>
        <button
          autoFocus
          className="icon-button"
          aria-label="Close settings"
          onClick={(e) => {
            pointerCloseRef.current = isPointerActivation(e);
            close();
          }}
        >
          <X size={20} />
        </button>
      </header>
      <div className="settings-body">
        <section aria-labelledby="timer-settings">
          <h3 id="timer-settings">Timer</h3>
          <div className="setting-row">
            <div>
              <label>Inspection</label>
              <p>Inspect before every solve.</p>
            </div>
            <Switch
              label="Inspection enabled"
              checked={p.inspectionEnabled}
              onChange={() =>
                update({ inspectionEnabled: !p.inspectionEnabled })
              }
            />
          </div>
          <div className="setting-row">
            <label htmlFor="hold-duration">
              Hold to start<span>Time needed to get ready.</span>
            </label>
            <ChoiceSelect
              id="hold-duration"
              value={p.holdMs}
              onValueChange={(value) => update({
                  holdMs: Number(value) as Preferences["holdMs"],
                })}
            >
              <ChoiceOption value={200}>200 ms</ChoiceOption>
              <ChoiceOption value={300}>300 ms</ChoiceOption>
              <ChoiceOption value={500}>500 ms</ChoiceOption>
            </ChoiceSelect>
          </div>
          <div className="setting-row">
            <div>
              <label>Hide running time</label>
              <p>See the result when you stop.</p>
            </div>
            <Switch
              label="Hide running time"
              checked={p.hideRunningTime}
              onChange={() => update({ hideRunningTime: !p.hideRunningTime })}
            />
          </div>
        </section>
        <section aria-labelledby="inspection-settings">
          <h3 id="inspection-settings">Inspection</h3>
          <p className="settings-note">
            15 seconds. +2 from 15.000s; DNF from 17.000s. Inspection ends when
            you release to start.
          </p>
          <div className="setting-row">
            <div>
              <label>Warning indicators</label>
              <p>Show 8 and 12 second reminders.</p>
            </div>
            <Switch
              label="Inspection warning indicators"
              checked={p.inspectionWarnings}
              onChange={() =>
                update({ inspectionWarnings: !p.inspectionWarnings })
              }
            />
          </div>
          <div className="setting-row">
            <div>
              <label>Warning sound</label>
              <p>
                {p.warningSound
                  ? "Tones at 8 and 12 seconds."
                  : "Muted. Visual warnings still work."}
              </p>
            </div>
            <Switch
              label="Inspection warning sound"
              checked={p.warningSound}
              disabled={!p.inspectionWarnings}
              onChange={() => update({ warningSound: !p.warningSound })}
            />
          </div>
          <div className="setting-row setting-row-volume">
            <div>
              <label htmlFor="warning-volume-slider">Warning volume</label>
              <p>
                {!p.inspectionWarnings || !p.warningSound
                  ? "Enable warning sound to adjust."
                  : p.warningVolume === 0
                    ? "Silent (0%)."
                    : `Plays at ${p.warningVolume}% volume.`}
              </p>
            </div>
            <div className="volume-control">
              <input
                id="warning-volume-slider"
                data-testid="settings-warning-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={p.warningVolume}
                disabled={!p.inspectionWarnings || !p.warningSound}
                aria-label="Inspection warning volume"
                aria-valuetext={
                  p.warningVolume === 0 ? "0%, silent" : `${p.warningVolume}%`
                }
                onPointerDown={() => {
                  pointerDraggingVolumeRef.current = true;
                  pendingVolumePreviewRef.current = null;
                }}
                onPointerUp={() => {
                  pointerDraggingVolumeRef.current = false;
                  const next = pendingVolumePreviewRef.current;
                  pendingVolumePreviewRef.current = null;
                  if (next !== null) {
                    triggerVolumePreview(next);
                  }
                }}
                onPointerCancel={() => {
                  pointerDraggingVolumeRef.current = false;
                  pendingVolumePreviewRef.current = null;
                }}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  update({ warningVolume: next });
                  if (pointerDraggingVolumeRef.current) {
                    pendingVolumePreviewRef.current = next;
                  } else {
                    triggerVolumePreview(next);
                  }
                }}
              />
              <span
                className="volume-value v3-mono"
                data-testid="settings-warning-volume-value"
              >
                {p.warningVolume}%
              </span>
            </div>
          </div>
        </section>
        <section aria-labelledby="community-settings">
          <h3 id="community-settings">Community Sharing</h3>
          <div className="setting-row">
            <div>
              <label>Share qualifying solves publicly</label>
              <p>
                Share qualifying solves close to your personal best. Time limits
                vary by puzzle. Your private history stays on your device.
              </p>
            </div>
            <Switch
              label="Share qualifying solves publicly"
              checked={p.sharePublicSolves}
              onChange={() => {
                const nextShare = !p.sharePublicSolves;
                if (!nextShare && usernameOptionEnabled) saveUsernameChoice();
                if (nextShare && !isValidCubingHandle(p.publicDisplayName)) {
                  update({
                    sharePublicSolves: true,
                    publicDisplayName: activeHandle,
                  });
                  return;
                }
                update({ sharePublicSolves: nextShare });
              }}
            />
          </div>
          {usernameOptionEnabled && (
            <div className="setting-row">
              <div>
                <label>Show my username on Community solves</label>
                <p>{username ? `Show @${username} on future shared solves. Existing posts won’t change.` :
                  communityAccountId ? "Set a username in Profile to use it here." : "Sign in to share under your username."}</p>
                {usernameSaveIssue && <p role="alert">Couldn’t save this choice on this browser.</p>}
              </div>
              <Switch
                label="Show my username on Community solves"
                checked={p.sharePublicSolves && usingUsername}
                disabled={!p.sharePublicSolves || !username}
                onChange={() => saveUsernameChoice(usingUsername ? undefined : username)}
              />
            </div>
          )}
          <div className="setting-row">
            <div>
              <label>Pseudonymous handle</label>
              <p>Generated handle shown on public highlights (no real names).</p>
            </div>
            <div className="handle-control">
              <code
                className="handle-badge"
                data-testid="community-handle-value"
              >
                {activeHandle}
              </code>
              <button
                type="button"
                className="data-transfer-btn"
                data-testid="reroll-community-handle"
                aria-label="Generate new Community handle"
                onClick={() => {
                  const nextHandle = generateCubingHandle();
                  setFallbackHandle(nextHandle);
                  update({ publicDisplayName: nextHandle });
                }}
              >
                <RefreshCw size={14} />
                <span>New handle</span>
              </button>
            </div>
          </div>
          <p className="settings-note">
            Off by default. Past solves never become public, and DNF solves are
            never shared. Self-deletion uses deletion tokens saved in this
            browser (up to 100 latest highlights, excluded from backups).
          </p>
        </section>
        <section aria-labelledby="appearance-settings">
          <h3 id="appearance-settings">Appearance</h3>
          <div className="setting-row">
            <label htmlFor="appearance">
              Theme<span>System follows your device.</span>
            </label>
            <ChoiceSelect
              aria-label="Theme"
              id="appearance"
              value={p.theme}
              onValueChange={(value) => update({ theme: value as Preferences["theme"] })}
            >
              <ChoiceOption value="system">System</ChoiceOption>
              <ChoiceOption value="light">Light</ChoiceOption>
              <ChoiceOption value="dark">Dark</ChoiceOption>
            </ChoiceSelect>
          </div>
        </section>
        <section aria-labelledby="data-settings">
          <h3 id="data-settings">Data &amp; application</h3>
          <p className="settings-note">
            By default your solves stay in this browser with no account, cookies,
            or tracking. Only opt-in features (account sync, Community
            highlights and online Battles) send data to A Perm servers. Export a
            backup to safeguard local data.
          </p>
          {open && (
            <Suspense fallback={<p className="settings-note">Loading backup tools…</p>}>
              <DataTransfer onImported={onDataImported} />
            </Suspense>
          )}
          <p className="app-version">A Perm (Beta) · Timer &amp; algorithm library</p>
          <p className="settings-note wca-disclaimer">
            A Perm is an independent, unofficial speedcubing tool and is not
            affiliated with or endorsed by the World Cube Association (WCA).
          </p>
          {onOpenLegal && (
            <div className="settings-legal-links" aria-label="Legal and licensing pages">
              {(
                [
                  ["privacy", "Privacy Policy"],
                  ["terms", "Terms of Use"],
                  ["community", "Community Rules"],
                  ["licenses", "Open Source & Licenses"],
                  ["contact", "Contact & Removal"],
                ] as const
              ).map(([sec, label]) => (
                <button
                  key={sec}
                  type="button"
                  className="text-button legal-inline-link"
                  onClick={() => {
                    legalNavRef.current = true;
                    onOpenLegal(sec);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {showInspectionFootnote && (
            <p className="field-note">
              8s and 12s warnings; 15.00s–16.99s adds +2; 17.00s+ is DNF.
            </p>
          )}
        </section>
      </div>
    </Dialog>
  );
}
