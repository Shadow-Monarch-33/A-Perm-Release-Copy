import { useRef, useState } from "react";
import {
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useOptionalAccount } from "../accounts/AccountProvider";
import {
  clearScopedFavorites,
  createScopedExecutionRepository,
  createScopedPracticeRepository,
  createScopedSolveRepository,
} from "../accounts/scopedRepositories";
import { deviceStorageKey } from "../accounts/scopeManager";
import { maskEmail } from "../accounts/syncEngine";
import { preferencesKey } from "../data/preferences";
import {
  clearSelectedLocalData,
  getOwnedCommunityTokenCount,
  type LocalClearScope,
} from "../data/localReset";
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
  const account = useOptionalAccount();
  const isSignedIn = account?.scope.kind === "account";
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
  const [clearExpanded, setClearExpanded] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearStatus, setClearStatus] = useState("");
  const [ownedTokenCount, setOwnedTokenCount] = useState(() =>
    getOwnedCommunityTokenCount(),
  );
  const [clearScope, setClearScope] = useState<LocalClearScope>({
    solvesAndSessions: true,
    practice: true,
    execution: true,
    challenges: true,
    battles: true,
    preferencesAndFavorites: true,
    communityTokens: true,
  });

  const anyClearSelected = isSignedIn
    ? Boolean(
        clearScope.solvesAndSessions ||
          clearScope.practice ||
          clearScope.execution ||
          clearScope.preferencesAndFavorites,
      )
    : Object.values(clearScope).some(Boolean);

  async function handleConfirmClear() {
    if (!anyClearSelected) return;
    setBusy(true);
    setError("");
    setClearStatus("");
    try {
      if (isSignedIn && account && account.scope.kind === "account") {
        const activeScope = account.scope;
        if (clearScope.solvesAndSessions) {
          await createScopedSolveRepository(() => activeScope).clear();
        }
        if (clearScope.practice) {
          await createScopedPracticeRepository(() => activeScope).clear();
        }
        if (clearScope.execution) {
          await createScopedExecutionRepository(() => activeScope).clear();
        }
        if (clearScope.preferencesAndFavorites) {
          await clearScopedFavorites(activeScope);
          localStorage.removeItem(
            deviceStorageKey(activeScope, preferencesKey, "preferences"),
          );
        }
        account.notifyLocalWrite();
        setClearConfirmOpen(false);
        setClearExpanded(false);
        setClearStatus(
          `Selected account data cleared for ${maskEmail(activeScope.email)}. Guest browser data was not modified.`,
        );
        await onImported?.();
        return;
      }

      await clearSelectedLocalData(clearScope);
      setOwnedTokenCount(getOwnedCommunityTokenCount());
      setClearConfirmOpen(false);
      setClearExpanded(false);
      setPendingBackup(null);
      setPlan(null);
      setResult(null);
      setCheckpoint(null);
      setClearStatus("Selected local data cleared from this browser.");
      await onImported?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not clear local data.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    setBusy(true);
    setError("");
    setExportStatus("");
    try {
      if (isSignedIn && account) {
        const exp = await account.exportAccountBackup();
        await getPlatformAdapter().saveJsonFile(exp.filename, exp.json);
        setExportStatus(
          exp.reflectsServer
            ? "Exported confirmed account snapshot. Guest browser data excluded."
            : `Exported local account state (${exp.pendingCount} pending, ${exp.conflictedCount} conflicts). Guest browser data excluded.`,
        );
        return;
      }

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
      {isSignedIn && account?.scope.kind === "account" && (
        <p className="data-transfer-note" role="note" data-testid="data-transfer-account-scope">
          Signed in as {maskEmail(account.scope.email)}. Export and clear actions
          apply only to this account; guest browser records remain separate.
        </p>
      )}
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
          disabled={busy || isSignedIn}
          title={
            isSignedIn
              ? "V1 device backup import is available in guest mode."
              : undefined
          }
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

      <p className="settings-note">
        Backup files are unencrypted JSON (including opponent battle handles),
        exclude Community deletion tokens, and resume per store if interrupted.
      </p>

      <div className="clear-local-section">
        <button
          type="button"
          className="text-button data-transfer-btn danger"
          disabled={busy}
          data-testid="open-clear-local-data-btn"
          onClick={() => {
            setOwnedTokenCount(getOwnedCommunityTokenCount());
            setClearConfirmOpen(false);
            setClearExpanded((v) => !v);
          }}
        >
          <Trash2 size={15} />
          <span>{clearExpanded ? "Hide local data reset" : "Clear local data…"}</span>
        </button>

        {clearStatus && (
          <p className="data-transfer-status" role="status" data-testid="clear-local-status">
            <CheckCircle2 size={15} />
            <span>{clearStatus}</span>
          </p>
        )}

        {clearExpanded && (
          <div className="backup-plan-card" data-testid="clear-local-panel">
            <h4>Choose local data to permanently remove</h4>
            {(isSignedIn
              ? ([
                  ["solvesAndSessions", "Timer solves"],
                  ["practice", "Practice drills & accuracy stats"],
                  ["execution", "Execution training attempts"],
                  ["preferencesAndFavorites", "Device settings & algorithm favorites"],
                ] as const)
              : ([
                  ["solvesAndSessions", "Timer solves & sessions"],
                  ["practice", "Practice drills & accuracy stats"],
                  ["execution", "Execution training attempts"],
                  ["challenges", "Challenges & Ghost Race history"],
                  ["battles", "Multiplayer Battle history"],
                  ["preferencesAndFavorites", "Settings & algorithm favorites"],
                  [
                    "communityTokens",
                    `Community self-delete tokens & daily quota (${ownedTokenCount} active)`,
                  ],
                ] as const)
            ).map(([key, label]) => (
              <label key={key} className="backup-checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(clearScope[key])}
                  disabled={busy}
                  onChange={(e) => {
                    setClearConfirmOpen(false);
                    setClearScope((prev) => ({
                      ...prev,
                      [key]: e.target.checked,
                    }));
                  }}
                />
                <span>{label}</span>
              </label>
            ))}

            {clearScope.communityTokens && ownedTokenCount > 0 && (
              <p className="data-transfer-warning" role="note" data-testid="clear-tokens-warning">
                Warning: this browser holds deletion tokens for {ownedTokenCount}{" "}
                published Community highlight(s). Clearing them removes self-delete
                from this browser (use Community Feed to delete highlights first, or
                contact us for removal).
              </p>
            )}

            {!clearConfirmOpen ? (
              <div className="backup-plan-actions">
                <button
                  type="button"
                  className="text-button data-transfer-btn danger"
                  disabled={busy || !anyClearSelected}
                  data-testid="clear-local-step1-btn"
                  onClick={() => setClearConfirmOpen(true)}
                >
                  Clear selected data
                </button>
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={() => setClearExpanded(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="backup-conflict-box" data-testid="clear-local-confirm-box">
                <p className="backup-conflict-heading">
                  Confirm permanent deletion from this browser?
                </p>
                <div className="backup-plan-actions">
                  <button
                    type="button"
                    className="text-button data-transfer-btn danger"
                    disabled={busy}
                    data-testid="clear-local-confirm-btn"
                    onClick={() => void handleConfirmClear()}
                  >
                    Yes, delete selected local data
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    disabled={busy}
                    onClick={() => setClearConfirmOpen(false)}
                  >
                    Keep data
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
