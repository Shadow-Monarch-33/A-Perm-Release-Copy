import { useRef, useState } from "react";
import { Download, Upload, AlertCircle, CheckCircle2, RotateCcw } from "lucide-react";
import {
  exportBackup,
  parseAndValidateBackupJson,
  type ApermBackupV1,
} from "../data/backup";
import { getPlatformAdapter } from "../platform";
import {
  clearImportCheckpoint,
  executeBackupImport,
  getUnresolvedConflicts,
  planBackupImport,
  readImportCheckpoint,
  type BackupImportDecisions,
  type BackupImportPlan,
  type ConflictResolution,
  type ImportCheckpoint,
  type ImportExecutionResult,
} from "../data/backupImport";

export default function DataTransfer({
  onImported,
}: {
  onImported?: () => Promise<void> | void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [pendingBackup, setPendingBackup] = useState<ApermBackupV1 | null>(null);
  const [plan, setPlan] = useState<BackupImportPlan | null>(null);
  const [conflictChoice, setConflictChoice] = useState<ConflictResolution | "">("");
  const [applyPreferences, setApplyPreferences] = useState(false);
  const [checkpoint, setCheckpoint] = useState<ImportCheckpoint | null>(() =>
    readImportCheckpoint(localStorage),
  );
  const [result, setResult] = useState<ImportExecutionResult | null>(null);

  async function handleExport() {
    setBusy(true);
    setError("");
    setExportStatus("");
    try {
      const { backup, skippedActiveChallenges } = await exportBackup();
      const json = JSON.stringify(backup, null, 2);
      const dateStr = new Date(backup.exportedAt).toISOString().slice(0, 10);
      await getPlatformAdapter().saveJsonFile(`aperm-backup-${dateStr}.json`, json);

      const skippedNote =
        skippedActiveChallenges > 0
          ? ` (${skippedActiveChallenges} active challenge skipped)`
          : "";
      setExportStatus(
        `Exported ${backup.data.solves.length} solves, ${backup.data.sessions.sessions.length} sessions, ${backup.data.executionAttempts.length} executions, ${backup.data.challenges.length} challenges, ${backup.data.battles.length} battles${skippedNote}. Public deletion tokens and active attempts excluded.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not export local backup.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleFileSelected(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    setConflictChoice("");
    setApplyPreferences(false);
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackupJson(text);
      if (!parsed.ok) {
        setPendingBackup(null);
        setPlan(null);
        setError(parsed.error);
        return;
      }
      const computedPlan = await planBackupImport(parsed.backup);
      setPendingBackup(parsed.backup);
      setPlan(computedPlan);
      const existingCheckpoint = readImportCheckpoint(localStorage);
      setCheckpoint(
        existingCheckpoint?.backupId === computedPlan.backupId
          ? existingCheckpoint
          : null,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to inspect backup file.",
      );
    } finally {
      setBusy(false);
    }
  }

  function buildDecisions(): BackupImportDecisions {
    const choice = conflictChoice || undefined;
    return {
      ...(choice
        ? {
            solves: choice,
            sessions: choice,
            practice: choice,
            execution: choice,
            challenges: choice,
            battles: choice,
          }
        : {}),
      applyPreferences,
      applyExecutionSelection: applyPreferences,
    };
  }

  async function runImport(resumeFrom: ImportCheckpoint | null) {
    if (!pendingBackup || !plan) return;
    const decisions = resumeFrom ? resumeFrom.decisions : buildDecisions();
    const unresolved = getUnresolvedConflicts(plan, decisions);
    if (unresolved.length > 0) {
      setError("Choose how to handle conflicting records before importing.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const execResult = await executeBackupImport(
        pendingBackup,
        plan,
        decisions,
        undefined,
        resumeFrom,
      );
      setResult(execResult);
      if (execResult.ok) {
        setCheckpoint(null);
        const refreshedPlan = await planBackupImport(pendingBackup);
        setPlan(refreshedPlan);
        await onImported?.();
      } else {
        setCheckpoint(readImportCheckpoint(localStorage));
        setError(execResult.error ?? "Import paused after a storage error.");
      }
    } catch (err) {
      setCheckpoint(readImportCheckpoint(localStorage));
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  const needsConflictDecision =
    Boolean(plan && plan.totalConflicts > 0) && conflictChoice === "";

  return (
    <div className="data-transfer" data-testid="data-transfer">
      <div className="data-transfer-actions">
        <button
          type="button"
          className="text-button data-transfer-btn"
          disabled={busy}
          onClick={() => void handleExport()}
          data-testid="backup-export-btn"
        >
          <Download size={15} />
          <span>Export backup JSON</span>
        </button>

        <button
          type="button"
          className="text-button data-transfer-btn"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          data-testid="backup-import-btn"
        >
          <Upload size={15} />
          <span>Import backup JSON</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          hidden
          disabled={busy}
          aria-label="Choose backup JSON file"
          data-testid="backup-import-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void handleFileSelected(file);
          }}
        />
      </div>

      {exportStatus && (
        <p className="data-transfer-status" role="status" data-testid="backup-export-status">
          <CheckCircle2 size={15} />
          <span>{exportStatus}</span>
        </p>
      )}

      {error && (
        <p className="data-transfer-error" role="alert" data-testid="backup-error">
          <AlertCircle size={15} />
          <span>{error}</span>
        </p>
      )}

      {plan && pendingBackup && (
        <div className="backup-plan-card" data-testid="backup-import-plan">
          <h4>Backup Preview ({new Date(plan.exportedAt).toLocaleString()})</h4>
          <p className="settings-note">
            Merge-only import. Existing records are preserved; imported solves stay
            private and never publish to Community. Each database writes sequentially.
          </p>
          <dl className="backup-plan-summary">
            <div>
              <dt>New solves</dt>
              <dd>{plan.solves.added.length}</dd>
            </div>
            <div>
              <dt>New sessions</dt>
              <dd>{plan.sessions.added.length}</dd>
            </div>
            <div>
              <dt>New practice / exec</dt>
              <dd>{plan.practice.added.length + plan.execution.added.length}</dd>
            </div>
            <div>
              <dt>New challenges / battles</dt>
              <dd>{plan.challenges.added.length + plan.battles.added.length}</dd>
            </div>
            <div>
              <dt>New favorites</dt>
              <dd>{plan.favoritesAddedCount + plan.importedFavoritesAddedCount}</dd>
            </div>
            <div>
              <dt>Conflicts</dt>
              <dd data-testid="backup-conflict-count">{plan.totalConflicts}</dd>
            </div>
          </dl>

          {plan.totalConflicts > 0 && (
            <div className="backup-conflict-box" data-testid="backup-conflict-box">
              <p className="backup-conflict-heading">
                {plan.totalConflicts} conflicting record(s) share an existing ID with different data:
              </p>
              <label className="backup-radio-row">
                <input
                  type="radio"
                  name="backup-conflict-choice"
                  value="keep-local"
                  checked={conflictChoice === "keep-local"}
                  onChange={() => setConflictChoice("keep-local")}
                />
                <span>Keep local versions (recommended)</span>
              </label>
              <label className="backup-radio-row">
                <input
                  type="radio"
                  name="backup-conflict-choice"
                  value="use-backup"
                  checked={conflictChoice === "use-backup"}
                  onChange={() => setConflictChoice("use-backup")}
                />
                <span>Replace conflicting records with backup versions</span>
              </label>
            </div>
          )}

          {plan.preferencesDiffer && (
            <label className="backup-checkbox-row">
              <input
                type="checkbox"
                checked={applyPreferences}
                onChange={(e) => setApplyPreferences(e.target.checked)}
              />
              <span>Also apply preferences &amp; theme from backup</span>
            </label>
          )}

          <div className="backup-plan-actions">
            {checkpoint && (
              <button
                type="button"
                className="text-button data-transfer-btn"
                disabled={busy}
                onClick={() => void runImport(checkpoint)}
                data-testid="backup-retry-btn"
              >
                <RotateCcw size={15} />
                <span>
                  Retry remaining stores ({checkpoint.completedStores.length}/8 done)
                </span>
              </button>
            )}
            <button
              type="button"
              className="text-button data-transfer-btn primary"
              disabled={busy || needsConflictDecision || (!plan.hasAnyChanges && !checkpoint)}
              onClick={() => void runImport(null)}
              data-testid="backup-apply-btn"
            >
              <span>
                {!plan.hasAnyChanges && !checkpoint
                  ? "Already up to date"
                  : "Merge backup into device"}
              </span>
            </button>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => {
                setPendingBackup(null);
                setPlan(null);
                setResult(null);
                setError("");
                if (checkpoint) {
                  clearImportCheckpoint(localStorage);
                  setCheckpoint(null);
                }
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {result?.ok && (
        <p className="data-transfer-status" role="status" data-testid="backup-import-success">
          <CheckCircle2 size={15} />
          <span>
            Backup merged ({result.writtenCounts.solves ?? 0} solves,{" "}
            {result.writtenCounts.sessions ?? 0} sessions,{" "}
            {(result.writtenCounts.practice ?? 0) +
              (result.writtenCounts.execution ?? 0)}{" "}
            practice/execution,{" "}
            {(result.writtenCounts.challenges ?? 0) +
              (result.writtenCounts.battles ?? 0)}{" "}
            challenges/battles).
          </span>
        </p>
      )}
    </div>
  );
}
