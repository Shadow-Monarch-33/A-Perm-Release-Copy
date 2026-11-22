import { useRef, useState } from "react";
import { RefreshCw, Settings2, SlidersHorizontal } from "lucide-react";
import { Switch } from "../Switch";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { IconButton } from "./IconButton";
import { PenaltyActions } from "./PenaltyActions";
import { Popover } from "./Popover";
import { ResultValue } from "./ResultValue";
import { ScreenHeader } from "./ScreenHeader";
import { StatusMessage } from "./StatusMessage";
import { Tabs } from "./Tabs";
import type { Penalty } from "../../core/penalties";

export default function PrimitivesDemo() {
  const [tab, setTab] = useState<"controls" | "feedback" | "overlays">(
    "controls",
  );
  const [switched, setSwitched] = useState(true);
  const [penalty, setPenalty] = useState<Penalty>("none");
  const [sampleName, setSampleName] = useState("Guest cuber");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [darkTheme, setDarkTheme] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.dataset.theme === "dark",
  );
  const popoverTriggerRef = useRef<HTMLButtonElement>(null);

  function toggleTheme() {
    const next = !darkTheme;
    setDarkTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next ? "dark" : "light";
    }
  }

  return (
    <main className="primitives-demo">
      <ScreenHeader
        title="Design primitives"
        subtitle="Shared interaction building blocks and surface tokens for A Perm 2.0."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              {darkTheme ? "Switch to light preview" : "Switch to dark preview"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                window.location.hash = "#/timer";
              }}
            >
              Back to Timer
            </Button>
          </>
        }
      />

      <Tabs
        ariaLabel="Primitive categories"
        value={tab}
        onChange={setTab}
        items={[
          { id: "controls", label: "Controls" },
          { id: "feedback", label: "Feedback & Results" },
          { id: "overlays", label: "Overlays" },
        ]}
      />

      <section
        className="primitives-section"
        role="tabpanel"
        hidden={tab !== "controls"}
        aria-label="Controls panel"
      >
        <h2>Buttons, Icon Buttons & Fields</h2>
        <div className="primitives-row">
          <Button variant="primary">Primary action</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <IconButton aria-label="Refresh scramble">
            <RefreshCw size={18} />
          </IconButton>
          <IconButton aria-label="Scramble options" variant="ghost">
            <SlidersHorizontal size={18} />
          </IconButton>
        </div>
        <div className="primitives-row">
          <Field
            label="Display name"
            hint="Used in Live Battle and Community Highlights."
            error={!sampleName.trim() ? "Display name is required." : undefined}
          >
            <input
              type="text"
              value={sampleName}
              onChange={(e) => setSampleName(e.target.value)}
            />
          </Field>
          <div>
            <Switch
              label="Inspection enabled"
              checked={switched}
              onChange={() => setSwitched((s) => !s)}
            />
          </div>
        </div>
      </section>

      <section
        className="primitives-section"
        role="tabpanel"
        hidden={tab !== "feedback"}
        aria-label="Feedback & Results panel"
      >
        <h2>Status Messages, Results & Penalties</h2>
        <StatusMessage tone="info">
          Timer settings are saved locally on this device.
        </StatusMessage>
        <StatusMessage tone="success">
          Solve recorded without blocking your next scramble.
        </StatusMessage>
        <StatusMessage tone="warning">
          Offline backup import skips unconfirmed challenge attempts.
        </StatusMessage>
        <StatusMessage tone="danger">
          Publication failed; your local solve remains safe for retry.
        </StatusMessage>
        <div className="primitives-row">
          <ResultValue duration={8420} manualPenalty={penalty} />
          <PenaltyActions value={penalty} onSelect={(p) => setPenalty(p)} />
        </div>
      </section>

      <section
        className="primitives-section"
        role="tabpanel"
        hidden={tab !== "overlays"}
        aria-label="Overlays panel"
      >
        <h2>Dialog & Popover Primitives</h2>
        <div className="primitives-row">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            <Settings2 size={16} />
            Open sample dialog
          </Button>
          <button
            ref={popoverTriggerRef}
            type="button"
            className="ui-btn ui-btn-secondary ui-btn-md"
            onClick={() => setPopoverOpen((v) => !v)}
          >
            Open sample popover
          </button>
        </div>

        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          ariaLabelledBy="sample-dialog-title"
        >
          <h2 id="sample-dialog-title">Sample modal dialog</h2>
          <p>Escape and Tab containment are coordinated via InputProvider.</p>
          <div className="dialog-actions">
            <Button variant="primary" autoFocus onClick={() => setDialogOpen(false)}>
              Close dialog
            </Button>
          </div>
        </Dialog>

        <Popover
          open={popoverOpen}
          onClose={() => setPopoverOpen(false)}
          triggerRef={popoverTriggerRef}
          ariaLabel="Sample popover"
          className="puzzle-popover"
        >
          <p>Sample popover content with trapped Tab focus.</p>
          <Button size="sm" onClick={() => setPopoverOpen(false)}>
            Dismiss popover
          </Button>
        </Popover>
      </section>
    </main>
  );
}
