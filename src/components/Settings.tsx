import { lazy, Suspense, useRef } from "react";
import { X } from "lucide-react";
import type { Preferences } from "../data/preferences";
import { Switch } from "./Switch";
import { Dialog } from "./ui/Dialog";
import { useOptionalInputCoordinator } from "../input/InputProvider";
import { focusTimerSurface, isPointerActivation } from "../input/focus";

const DataTransfer = lazy(() => import("./DataTransfer"));

export function Settings({
  open,
  close,
  preferences,
  update,
  onDataImported,
}: {
  open: boolean;
  close: () => void;
  preferences: Preferences;
  update: (patch: Partial<Omit<Preferences, "version">>) => void;
  onDataImported?: () => Promise<void> | void;
}) {
  const coordinator = useOptionalInputCoordinator();
  const pointerCloseRef = useRef(false);
  const p = preferences;

  return (
    <Dialog
      open={open}
      onClose={close}
      ariaLabelledBy="settings-title"
      className="settings-dialog"
      onRestoreFocus={(_origin, pointerBackdrop) => {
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
            <select
              id="hold-duration"
              value={p.holdMs}
              onChange={(e) =>
                update({
                  holdMs: Number(e.target.value) as Preferences["holdMs"],
                })
              }
            >
              <option value={200}>200 ms</option>
              <option value={300}>300 ms</option>
              <option value={500}>500 ms</option>
            </select>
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
              onChange={() =>
                update({ sharePublicSolves: !p.sharePublicSolves })
              }
            />
          </div>
          <div className="setting-row">
            <label htmlFor="public-display-name">
              Guest display name<span>Casual name shown on shared highlights (not verified).</span>
            </label>
            <input
              id="public-display-name"
              type="text"
              maxLength={32}
              placeholder="Guest cuber"
              value={p.publicDisplayName}
              onChange={(e) =>
                update({ publicDisplayName: e.target.value.slice(0, 32) })
              }
            />
          </div>
          <p className="settings-note">
            Off by default. Existing historical solves never become public. DNF
            solves are never published. You can delete any highlight you shared
            from Community.
          </p>
        </section>
        <section aria-labelledby="appearance-settings">
          <h3 id="appearance-settings">Appearance</h3>
          <div className="setting-row">
            <label htmlFor="appearance">
              Theme<span>System follows your device.</span>
            </label>
            <select
              aria-label="Theme"
              id="appearance"
              value={p.theme}
              onChange={(e) =>
                update({ theme: e.target.value as Preferences["theme"] })
              }
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
        </section>
        <section aria-labelledby="data-settings">
          <h3 id="data-settings">Data &amp; application</h3>
          <p className="settings-note">
            Your solves are stored only in this browser. No account or tracking.
            Export a validated backup to transfer or safeguard your history.
          </p>
          {open && (
            <Suspense fallback={<p className="settings-note">Loading backup tools…</p>}>
              <DataTransfer onImported={onDataImported} />
            </Suspense>
          )}
          <p className="app-version">A Perm 2.0 · Timer &amp; algorithm library</p>
          <a
            className="regulations-link"
            href="https://www.worldcubeassociation.org/regulations/#A4d"
            target="_blank"
            rel="noreferrer"
          >
            Inspection rules · WCA Regulations
          </a>
        </section>
      </div>
    </Dialog>
  );
}
