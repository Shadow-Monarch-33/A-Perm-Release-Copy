import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Preferences } from "../data/preferences";
import { Switch } from "./Switch";
export function Settings({
  open,
  close,
  preferences,
  update,
}: {
  open: boolean;
  close: () => void;
  preferences: Preferences;
  update: (patch: Partial<Omit<Preferences, "version">>) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) {
      if (!ref.current?.open) {
        ref.current?.showModal();
      }
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    } else if (ref.current?.open) {
      ref.current.close();
    }
  }, [open]);

  const dismiss = () => {
    ref.current?.close();
    close();
  };

  const p = preferences;
  return (
    <dialog
      ref={ref}
      className="settings-dialog"
      aria-labelledby="settings-title"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
      data-timer-shortcuts="off"
    >
      <header className="settings-heading">
        <div>
          <h2 id="settings-title">Settings</h2>

        </div>
        <button
          autoFocus
          className="icon-button"
          aria-label="Close settings"
          onClick={dismiss}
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
          <h3 id="data-settings">Data & application</h3>
          <p className="settings-note">
            Your solves are stored only in this browser. No account or tracking.
            Clearing browser data removes your history. Delete solves or clear
            history from Recent solves.
          </p>
          <p className="app-version">A Perm 1.0 · Timer & algorithm library</p>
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
    </dialog>
  );
}
