import { X } from "lucide-react";
import { useRef } from "react";
import { isPointerActivation } from "../../input/focus";
import type { Solve } from "../../data/solves";
import type { Penalty } from "../../core/penalties";
import { statistics, formatStatistic } from "../../core/statistics";
import { Dialog } from "../../components/ui/Dialog";
import { History } from "../../components/History";

export function HistoryDrawer({
  open,
  onClose,
  onRestoreFocus,
  solves,
  loading,
  locked,
  activeSessionName,
  onRemove,
  onClear,
  onSetPenalty,
  onNestedDialog,
}: {
  open: boolean;
  onClose: () => void;
  onRestoreFocus: (pointerDismissal: boolean) => boolean;
  solves: Solve[];
  loading: boolean;
  locked: boolean;
  activeSessionName?: string;
  onRemove: (id: string) => Promise<void>;
  onClear: () => Promise<void>;
  onSetPenalty: (id: string, penalty: Penalty) => Promise<unknown>;
  onNestedDialog: (open: boolean) => void;
}) {
  const stats = statistics(solves);
  const pointerClose = useRef(false);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      onRestoreFocus={(_origin, pointerBackdrop) => {
        const pointer = pointerClose.current || pointerBackdrop;
        pointerClose.current = false;
        return onRestoreFocus(pointer);
      }}
      ariaLabelledBy="v3-history-drawer-title"
      className="v3-drawer"
    >
      <header className="v3-drawer-head">
        <div>
          <h2 id="v3-history-drawer-title" tabIndex={-1}>
            {activeSessionName ?? "Main Session"}
          </h2>
          <p className="v3-drawer-sub">
            {solves.length} {solves.length === 1 ? "solve" : "solves"}
          </p>
        </div>
        <button
          type="button"
          className="v3-icon-btn"
          aria-label="Close session drawer"
          onClick={(event) => {
            pointerClose.current = isPointerActivation(event);
            onClose();
          }}
        >
          <X size={18} />
        </button>
      </header>

      <dl className="v3-drawer-stats" aria-label="Session summary metrics">
        <div>
          <dt>PB</dt>
          <dd className="v3-mono">{formatStatistic(stats.pb)}</dd>
        </div>
        <div>
          <dt>Ao5</dt>
          <dd className="v3-mono">{formatStatistic(stats.ao5)}</dd>
        </div>
        <div>
          <dt>Ao12</dt>
          <dd className="v3-mono">{formatStatistic(stats.ao12)}</dd>
        </div>
      </dl>

      <div className="v3-drawer-body">
        <History
          solves={solves}
          loading={loading}
          locked={locked}
          remove={onRemove}
          clear={onClear}
          onDialog={onNestedDialog}
          setPenalty={onSetPenalty}
          activeSessionName={activeSessionName}
          animateDeletion
        />
      </div>
    </Dialog>
  );
}
