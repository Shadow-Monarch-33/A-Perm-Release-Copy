import {
  defaultBackupStores,
  readExecutionSelection,
  readFavorites,
  readImportedFavorites,
  readSessionsState,
  writeExecutionSelection,
  writeFavorites,
  writeImportedFavorites,
  writePreferences,
  writeSessionsState,
  type ApermBackupV1,
  type BackupStores,
} from "./backup";
import type { Entry } from "../challenges/engine";
import type { CompletedBattleRecord } from "./battles";
import type { ExecutionAttempt } from "../execution/records";
import type { Session } from "../practice/session";
import { readPreferences } from "./preferences";
import {
  DEFAULT_SESSION_NAME,
  reconcileSessionsWithSolves,
  type SessionsState,
  type SolvingSession,
} from "./sessions";
import { normalizeSolve, type Solve } from "./solves";

export const BACKUP_CHECKPOINT_KEY = "aperm-backup-import-checkpoint-v1";

export const IMPORT_STORE_ORDER = [
  "solves",
  "sessions",
  "preferences",
  "favorites",
  "practice",
  "execution",
  "challenges",
  "battles",
] as const;

export type ImportStoreName = (typeof IMPORT_STORE_ORDER)[number];
export type ConflictResolution = "keep-local" | "use-backup";

export interface StoreConflictItem<T = unknown> {
  id: string;
  label: string;
  local: T;
  incoming: T;
}

export interface StoreImportDiff<T> {
  added: T[];
  identicalCount: number;
  conflicts: StoreConflictItem<T>[];
}

export interface BackupImportPlan {
  backupId: string;
  exportedAt: number;
  solves: StoreImportDiff<Solve>;
  sessions: StoreImportDiff<SolvingSession>;
  practice: StoreImportDiff<Session>;
  execution: StoreImportDiff<ExecutionAttempt>;
  challenges: StoreImportDiff<Entry>;
  battles: StoreImportDiff<CompletedBattleRecord>;
  favoritesAddedCount: number;
  importedFavoritesAddedCount: number;
  preferencesDiffer: boolean;
  executionSelectionDiffer: boolean;
  totalAdditions: number;
  totalConflicts: number;
  hasAnyChanges: boolean;
}

export interface BackupImportDecisions {
  solves?: ConflictResolution;
  sessions?: ConflictResolution;
  practice?: ConflictResolution;
  execution?: ConflictResolution;
  challenges?: ConflictResolution;
  battles?: ConflictResolution;
  perRecord?: Record<string, ConflictResolution>;
  applyPreferences?: boolean;
  applyExecutionSelection?: boolean;
}

export interface ImportCheckpoint {
  version: 1;
  backupId: string;
  completedStores: ImportStoreName[];
  decisions: BackupImportDecisions;
  startedAt: number;
}

export interface ImportExecutionResult {
  ok: boolean;
  completedStores: ImportStoreName[];
  failedStore?: ImportStoreName;
  error?: string;
  checkpointSaved: boolean;
  writtenCounts: Partial<Record<ImportStoreName, number>>;
}

function canonicalSort(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalSort);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = canonicalSort(v);
    }
    return out;
  }
  return value;
}

export function canonicalEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonicalSort(a)) === JSON.stringify(canonicalSort(b));
}

export function computeBackupId(backup: ApermBackupV1): string {
  const input = JSON.stringify({
    exportedAt: backup.exportedAt,
    counts: [
      backup.data.solves.length,
      backup.data.sessions.sessions.length,
      backup.data.practiceSessions.length,
      backup.data.executionAttempts.length,
      backup.data.challenges.length,
      backup.data.battles.length,
    ],
    firstSolve: backup.data.solves[0]?.id ?? null,
    lastSolve: backup.data.solves.at(-1)?.id ?? null,
    firstChallenge: backup.data.challenges[0]?.definition.id ?? null,
  });
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `bkp-${backup.exportedAt}-${(hash >>> 0).toString(16)}`;
}

function diffById<T>(
  localItems: readonly T[],
  incomingItems: readonly T[],
  getId: (item: T) => string,
  getLabel: (item: T) => string,
  normalizeForCompare: (item: T) => unknown = (item) => item,
): StoreImportDiff<T> {
  const localMap = new Map<string, T>();
  for (const item of localItems) {
    localMap.set(getId(item), item);
  }
  const added: T[] = [];
  const conflicts: StoreConflictItem<T>[] = [];
  let identicalCount = 0;

  for (const incoming of incomingItems) {
    const id = getId(incoming);
    const local = localMap.get(id);
    if (!local) {
      added.push(incoming);
    } else if (
      canonicalEqual(normalizeForCompare(local), normalizeForCompare(incoming))
    ) {
      identicalCount += 1;
    } else {
      conflicts.push({
        id,
        label: getLabel(incoming),
        local,
        incoming,
      });
    }
  }

  return { added, identicalCount, conflicts };
}

function normalizeSessionForCompare(s: SolvingSession): unknown {
  if (s.isDefault && s.name === DEFAULT_SESSION_NAME && !s.archived) {
    return { ...s, createdAt: 0, updatedAt: 0 };
  }
  return s;
}

export async function planBackupImport(
  backup: ApermBackupV1,
  stores: BackupStores = defaultBackupStores(),
): Promise<BackupImportPlan> {
  const localPrefs = readPreferences(stores.storage);
  const localSolves = (await stores.solves.list()).map(normalizeSolve);
  const localSessions = readSessionsState(
    stores.storage,
    localPrefs.currentEvent,
  );
  const localFavs = new Set(readFavorites(stores.storage));
  const localImportedFavs = new Set(readImportedFavorites(stores.storage));
  const localExecSel = readExecutionSelection(stores.storage);
  const localPractice = await stores.practice.listAll();
  const localExecution = await stores.execution.list();
  const localChallenges = await stores.challenges.listRaw();
  const localBattles = await stores.battles.list();

  const solves = diffById(
    localSolves,
    backup.data.solves,
    (s) => s.id,
    (s) => `Solve ${s.id.slice(0, 8)} (${s.eventId ?? "333"})`,
    normalizeSolve,
  );
  const sessions = diffById(
    localSessions.sessions,
    backup.data.sessions.sessions,
    (s) => s.id,
    (s) => `Session "${s.name}" (${s.eventId})`,
    normalizeSessionForCompare,
  );
  const practice = diffById(
    localPractice.sessions,
    backup.data.practiceSessions,
    (s) => s.id,
    (s) => `Practice ${s.config.mode} (${s.config.collectionId})`,
  );
  const execution = diffById(
    localExecution,
    backup.data.executionAttempts,
    (a) => a.id,
    (a) => `Execution ${a.caseName} (${a.variantName})`,
  );
  const challenges = diffById(
    localChallenges,
    backup.data.challenges,
    (e) => e.definition.id,
    (e) => `Challenge ${e.definition.kind} (${e.definition.id.slice(0, 14)})`,
  );
  const battles = diffById(
    localBattles,
    backup.data.battles,
    (b) => b.matchId,
    (b) => `Battle ${b.roomCode} vs ${b.opponentNickname}`,
  );

  const favoritesAddedCount = backup.data.favorites.filter(
    (id) => !localFavs.has(id),
  ).length;
  const importedFavoritesAddedCount = backup.data.importedFavorites.filter(
    (id) => !localImportedFavs.has(id),
  ).length;
  const preferencesDiffer = !canonicalEqual(
    localPrefs,
    backup.data.preferences,
  );
  const executionSelectionDiffer =
    backup.data.executionSelection !== null &&
    !canonicalEqual(localExecSel, backup.data.executionSelection);

  const totalAdditions =
    solves.added.length +
    sessions.added.length +
    practice.added.length +
    execution.added.length +
    challenges.added.length +
    battles.added.length +
    favoritesAddedCount +
    importedFavoritesAddedCount;

  const totalConflicts =
    solves.conflicts.length +
    sessions.conflicts.length +
    practice.conflicts.length +
    execution.conflicts.length +
    challenges.conflicts.length +
    battles.conflicts.length;

  const hasAnyChanges =
    totalAdditions > 0 ||
    totalConflicts > 0 ||
    preferencesDiffer ||
    executionSelectionDiffer;

  return {
    backupId: computeBackupId(backup),
    exportedAt: backup.exportedAt,
    solves,
    sessions,
    practice,
    execution,
    challenges,
    battles,
    favoritesAddedCount,
    importedFavoritesAddedCount,
    preferencesDiffer,
    executionSelectionDiffer,
    totalAdditions,
    totalConflicts,
    hasAnyChanges,
  };
}

export function getUnresolvedConflicts(
  plan: BackupImportPlan,
  decisions: BackupImportDecisions,
): { store: ImportStoreName; conflict: StoreConflictItem }[] {
  const unresolved: { store: ImportStoreName; conflict: StoreConflictItem }[] =
    [];
  const groups = [
    ["solves", plan.solves, (s: Solve) => s.id],
    ["sessions", plan.sessions, (s: SolvingSession) => s.id],
    ["practice", plan.practice, (s: Session) => s.id],
    ["execution", plan.execution, (a: ExecutionAttempt) => a.id],
    ["challenges", plan.challenges, (e: Entry) => e.definition.id],
    ["battles", plan.battles, (b: CompletedBattleRecord) => b.matchId],
  ] as const;

  for (const [store, diff, getId] of groups) {
    const storeChoice = decisions[store];
    for (const conflict of diff.conflicts) {
      const idKey = `${store}:${getId(conflict.incoming as never)}`;
      const choice = decisions.perRecord?.[idKey] ?? storeChoice;
      if (choice !== "keep-local" && choice !== "use-backup") {
        unresolved.push({ store, conflict });
      }
    }
  }
  return unresolved;
}

function resolveConflicts<T>(
  diff: StoreImportDiff<T>,
  storeKey: keyof Omit<
    BackupImportDecisions,
    "perRecord" | "applyPreferences" | "applyExecutionSelection"
  >,
  decisions: BackupImportDecisions,
  getId: (item: T) => string,
): T[] {
  const writes: T[] = [...diff.added];
  for (const conflict of diff.conflicts) {
    const idKey = `${storeKey}:${getId(conflict.incoming)}`;
    const choice =
      decisions.perRecord?.[idKey] ?? decisions[storeKey] ?? "keep-local";
    if (choice === "use-backup") {
      writes.push(conflict.incoming);
    }
  }
  return writes;
}

export function readImportCheckpoint(
  storage: Pick<Storage, "getItem">,
): ImportCheckpoint | null {
  try {
    const raw = storage.getItem(BACKUP_CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ImportCheckpoint>;
    if (
      parsed.version !== 1 ||
      typeof parsed.backupId !== "string" ||
      !Array.isArray(parsed.completedStores)
    ) {
      return null;
    }
    const validStores = parsed.completedStores.filter((s): s is ImportStoreName =>
      (IMPORT_STORE_ORDER as readonly string[]).includes(s),
    );
    return {
      version: 1,
      backupId: parsed.backupId,
      completedStores: validStores,
      decisions:
        parsed.decisions && typeof parsed.decisions === "object"
          ? parsed.decisions
          : {},
      startedAt:
        typeof parsed.startedAt === "number" ? parsed.startedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearImportCheckpoint(
  storage: Pick<Storage, "removeItem">,
): void {
  try {
    storage.removeItem(BACKUP_CHECKPOINT_KEY);
  } catch {
    // ignore storage removal failure
  }
}

function saveCheckpoint(
  storage: Pick<Storage, "setItem">,
  checkpoint: ImportCheckpoint,
): boolean {
  try {
    storage.setItem(BACKUP_CHECKPOINT_KEY, JSON.stringify(checkpoint));
    return true;
  } catch {
    return false;
  }
}

export async function executeBackupImport(
  backup: ApermBackupV1,
  plan: BackupImportPlan,
  decisions: BackupImportDecisions = {},
  stores: BackupStores = defaultBackupStores(),
  resumeCheckpoint?: ImportCheckpoint | null,
): Promise<ImportExecutionResult> {
  const unresolved = getUnresolvedConflicts(plan, decisions);
  if (unresolved.length > 0) {
    return {
      ok: false,
      completedStores: [],
      error: `Explicit decision required for ${unresolved.length} conflicting record(s).`,
      checkpointSaved: false,
      writtenCounts: {},
    };
  }
  const completed = new Set<ImportStoreName>(
    resumeCheckpoint && resumeCheckpoint.backupId === plan.backupId
      ? resumeCheckpoint.completedStores
      : [],
  );
  const checkpoint: ImportCheckpoint = {
    version: 1,
    backupId: plan.backupId,
    completedStores: [...completed],
    decisions,
    startedAt: resumeCheckpoint?.startedAt ?? Date.now(),
  };
  const writtenCounts: Partial<Record<ImportStoreName, number>> = {};

  for (const store of IMPORT_STORE_ORDER) {
    if (completed.has(store)) continue;
    try {
      switch (store) {
        case "solves": {
          const toWrite = resolveConflicts(
            plan.solves,
            "solves",
            decisions,
            (s) => s.id,
          );
          if (toWrite.length > 0) {
            await stores.solves.putMany(toWrite);
          }
          writtenCounts.solves = toWrite.length;
          break;
        }
        case "sessions": {
          const currentPrefs = readPreferences(stores.storage);
          const localSessions = readSessionsState(
            stores.storage,
            currentPrefs.currentEvent,
          );
          const toWrite = resolveConflicts(
            plan.sessions,
            "sessions",
            decisions,
            (s) => s.id,
          );
          const mergedMap = new Map<string, SolvingSession>();
          for (const s of localSessions.sessions) mergedMap.set(s.id, s);
          for (const s of toWrite) mergedMap.set(s.id, s);

          const selectedByEvent = { ...localSessions.selectedByEvent };
          for (const [ev, sid] of Object.entries(
            backup.data.sessions.selectedByEvent,
          )) {
            if (!selectedByEvent[ev as keyof typeof selectedByEvent] && sid) {
              selectedByEvent[ev as keyof typeof selectedByEvent] = sid;
            }
          }

          const allSolves = await stores.solves.list();
          const mergedState: SessionsState = reconcileSessionsWithSolves(
            {
              version: 1,
              sessions: [...mergedMap.values()],
              selectedByEvent,
            },
            allSolves,
            currentPrefs.currentEvent,
          );
          if (toWrite.length > 0 || !canonicalEqual(localSessions, mergedState)) {
            writeSessionsState(stores.storage, mergedState);
          }
          writtenCounts.sessions = toWrite.length;
          break;
        }
        case "preferences": {
          let count = 0;
          if (decisions.applyPreferences && plan.preferencesDiffer) {
            writePreferences(stores.storage, backup.data.preferences);
            count += 1;
          }
          if (
            decisions.applyExecutionSelection &&
            backup.data.executionSelection
          ) {
            writeExecutionSelection(
              stores.storage,
              backup.data.executionSelection,
            );
            count += 1;
          }
          writtenCounts.preferences = count;
          break;
        }
        case "favorites": {
          let count = 0;
          if (plan.favoritesAddedCount > 0) {
            const merged = [
              ...new Set([
                ...readFavorites(stores.storage),
                ...backup.data.favorites,
              ]),
            ];
            writeFavorites(stores.storage, merged);
            count += plan.favoritesAddedCount;
          }
          if (plan.importedFavoritesAddedCount > 0) {
            const mergedImported = [
              ...new Set([
                ...readImportedFavorites(stores.storage),
                ...backup.data.importedFavorites,
              ]),
            ];
            writeImportedFavorites(stores.storage, mergedImported);
            count += plan.importedFavoritesAddedCount;
          }
          writtenCounts.favorites = count;
          break;
        }
        case "practice": {
          const toWrite = resolveConflicts(
            plan.practice,
            "practice",
            decisions,
            (s) => s.id,
          );
          const localPractice = await stores.practice.listAll();
          const latestToWrite =
            !localPractice.latestId && backup.data.practiceLatestId
              ? backup.data.practiceLatestId
              : null;
          if (toWrite.length > 0 || latestToWrite) {
            await stores.practice.importSessions(toWrite, latestToWrite);
          }
          writtenCounts.practice = toWrite.length;
          break;
        }
        case "execution": {
          const toWrite = resolveConflicts(
            plan.execution,
            "execution",
            decisions,
            (a) => a.id,
          );
          if (toWrite.length > 0) {
            await stores.execution.upsertMany(toWrite);
          }
          writtenCounts.execution = toWrite.length;
          break;
        }
        case "challenges": {
          const toWrite = resolveConflicts(
            plan.challenges,
            "challenges",
            decisions,
            (e) => e.definition.id,
          );
          if (toWrite.length > 0) {
            await stores.challenges.importEntries(toWrite);
          }
          writtenCounts.challenges = toWrite.length;
          break;
        }
        case "battles": {
          const toWrite = resolveConflicts(
            plan.battles,
            "battles",
            decisions,
            (b) => b.matchId,
          );
          if (toWrite.length > 0) {
            await stores.battles.putMany(toWrite);
          }
          writtenCounts.battles = toWrite.length;
          break;
        }
      }

      completed.add(store);
      checkpoint.completedStores = [...completed];
      saveCheckpoint(stores.storage, checkpoint);
    } catch (err) {
      const checkpointSaved = saveCheckpoint(stores.storage, checkpoint);
      return {
        ok: false,
        completedStores: [...completed],
        failedStore: store,
        error:
          err instanceof Error
            ? err.message
            : "Storage write failed while importing backup.",
        checkpointSaved,
        writtenCounts,
      };
    }
  }

  clearImportCheckpoint(stores.storage);
  return {
    ok: true,
    completedStores: [...completed],
    checkpointSaved: false,
    writtenCounts,
  };
}
