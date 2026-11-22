import { algorithmCases } from "../algorithms/data/cases";
import { favoritesKey, normalizeFavorites } from "../algorithms/favorites";
import { isEntry, type Entry } from "../challenges/engine";
import { challengeRepository } from "../challenges/repository";
import { isAttempt, type ExecutionAttempt } from "../execution/records";
import { executionRepository } from "../execution/repository";
import { isSession, type Session } from "../practice/session";
import { practiceRepository } from "../practice/repository";
import {
  isCompletedBattleRecord,
  listCompletedBattlesStrict,
  putCompletedBattles,
  type CompletedBattleRecord,
} from "./battles";
import {
  defaultPreferences,
  normalizePreferences,
  preferencesKey,
  readPreferences,
  type Preferences,
} from "./preferences";
import {
  normalizeSessionsState,
  readSessionsState,
  sessionsKey,
  writeSessionsState,
  type SessionsState,
} from "./sessions";
import {
  isSolve,
  normalizeSolve,
  solveRepository,
  type Solve,
  type SolveRepository,
} from "./solves";

export const BACKUP_FORMAT = "aperm-backup" as const;
export const BACKUP_VERSION = 1 as const;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
export const IMPORTED_FAVORITES_KEY = "cubelab-imported-favorites";
export const EXECUTION_SELECTION_KEY = "cubelab-execution-selection";

const VALID_CASE_IDS = new Set(algorithmCases.map((c) => c.id));
const EXECUTION_FAMILIES = new Set(["oll", "pll", "f2l", "cmll", "coll"]);

export interface ExecutionSelectionRecord {
  version: 1;
  family: string;
  caseId: string;
  variantId: string;
}

export interface ApermBackupV1 {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  data: {
    solves: Solve[];
    sessions: SessionsState;
    preferences: Preferences;
    favorites: string[];
    importedFavorites: string[];
    executionSelection: ExecutionSelectionRecord | null;
    practiceSessions: Session[];
    practiceLatestId: string | null;
    executionAttempts: ExecutionAttempt[];
    challenges: Entry[];
    battles: CompletedBattleRecord[];
  };
}

export interface BackupStores {
  storage: Storage;
  solves: Pick<SolveRepository, "list" | "putMany">;
  practice: Pick<
    typeof practiceRepository,
    "listAll" | "importSessions"
  >;
  execution: Pick<typeof executionRepository, "list" | "upsertMany">;
  challenges: Pick<typeof challengeRepository, "listRaw" | "importEntries">;
  battles: {
    list: () => Promise<CompletedBattleRecord[]>;
    putMany: (records: readonly CompletedBattleRecord[]) => Promise<void>;
  };
}

export function defaultBackupStores(): BackupStores {
  return {
    storage: localStorage,
    solves: solveRepository,
    practice: practiceRepository,
    execution: executionRepository,
    challenges: challengeRepository,
    battles: {
      list: () => listCompletedBattlesStrict(),
      putMany: (records) => putCompletedBattles(records),
    },
  };
}

export function readImportedFavorites(storage: Pick<Storage, "getItem">): string[] {
  try {
    const raw = JSON.parse(storage.getItem(IMPORTED_FAVORITES_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return [
      ...new Set(
        raw.filter(
          (x): x is string =>
            typeof x === "string" && x.startsWith("import-logiqx-"),
        ),
      ),
    ];
  } catch {
    return [];
  }
}

export function normalizeExecutionSelection(
  raw: unknown,
): ExecutionSelectionRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (
    v.version === 1 &&
    typeof v.family === "string" &&
    EXECUTION_FAMILIES.has(v.family) &&
    typeof v.caseId === "string" &&
    v.caseId.length < 200 &&
    typeof v.variantId === "string" &&
    v.variantId.length < 200
  ) {
    return {
      version: 1,
      family: v.family,
      caseId: v.caseId,
      variantId: v.variantId,
    };
  }
  return null;
}

export function readExecutionSelection(
  storage: Pick<Storage, "getItem">,
): ExecutionSelectionRecord | null {
  try {
    const raw = JSON.parse(storage.getItem(EXECUTION_SELECTION_KEY) ?? "null");
    return normalizeExecutionSelection(raw);
  } catch {
    return null;
  }
}

export function readFavorites(storage: Pick<Storage, "getItem">): string[] {
  try {
    const raw = JSON.parse(storage.getItem(favoritesKey) ?? "null");
    return normalizeFavorites(raw, VALID_CASE_IDS);
  } catch {
    return [];
  }
}

export function hasUnconfirmedChallengeAttempt(entry: Entry): boolean {
  return entry.attempts.some((a) => a.status !== "confirmed");
}

export async function exportBackup(
  stores: BackupStores = defaultBackupStores(),
  now = Date.now(),
): Promise<{ backup: ApermBackupV1; skippedActiveChallenges: number }> {
  // Never read deletion tokens (aperm-owned-public-solves-v1), quota (aperm-pub-quota-v1),
  // stop-recovery journal (aperm-challenge-stop-v1), or any sessionStorage credentials.
  const preferences = readPreferences(stores.storage);
  const solves = (await stores.solves.list()).map(normalizeSolve);
  const sessions = readSessionsState(
    stores.storage,
    preferences.currentEvent,
    now,
  );
  const favorites = readFavorites(stores.storage);
  const importedFavorites = readImportedFavorites(stores.storage);
  const executionSelection = readExecutionSelection(stores.storage);
  const practiceData = await stores.practice.listAll();
  const executionAttempts = await stores.execution.list();
  const rawChallenges = await stores.challenges.listRaw();
  const challenges = rawChallenges.filter(
    (entry) => !hasUnconfirmedChallengeAttempt(entry),
  );
  const skippedActiveChallenges = rawChallenges.length - challenges.length;
  const battles = await stores.battles.list();

  return {
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: now,
      data: {
        solves,
        sessions,
        preferences,
        favorites,
        importedFavorites,
        executionSelection,
        practiceSessions: practiceData.sessions,
        practiceLatestId: practiceData.latestId,
        executionAttempts,
        challenges,
        battles,
      },
    },
    skippedActiveChallenges,
  };
}

export type ValidationResult =
  | { ok: true; backup: ApermBackupV1 }
  | { ok: false; error: string };

export function parseAndValidateBackupJson(jsonText: string): ValidationResult {
  if (typeof jsonText !== "string" || !jsonText.trim()) {
    return { ok: false, error: "Backup file is empty." };
  }
  if (jsonText.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: "Backup file exceeds the 25 MB validation limit.",
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "Backup file is not valid JSON." };
  }
  return validateBackup(parsed);
}

export function validateBackup(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Backup root must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT) {
    return { ok: false, error: "Unrecognized backup format." };
  }
  if (obj.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup version (${String(obj.version)}).`,
    };
  }
  if (
    typeof obj.exportedAt !== "number" ||
    !Number.isFinite(obj.exportedAt) ||
    obj.exportedAt <= 0
  ) {
    return { ok: false, error: "Backup export timestamp is invalid." };
  }
  if (!obj.data || typeof obj.data !== "object" || Array.isArray(obj.data)) {
    return { ok: false, error: "Backup data payload is missing." };
  }

  const d = obj.data as Record<string, unknown>;

  if (!Array.isArray(d.solves)) {
    return { ok: false, error: "Backup solves list must be an array." };
  }
  const solves: Solve[] = [];
  const seenSolveIds = new Set<string>();
  for (let i = 0; i < d.solves.length; i++) {
    const item = d.solves[i];
    if (!isSolve(item)) {
      return { ok: false, error: `Invalid solve record at index ${i}.` };
    }
    const normalized = normalizeSolve(item);
    if (seenSolveIds.has(normalized.id)) {
      return {
        ok: false,
        error: `Duplicate solve ID "${normalized.id}" in backup.`,
      };
    }
    seenSolveIds.add(normalized.id);
    solves.push(normalized);
  }

  const preferences =
    d.preferences === undefined
      ? { ...defaultPreferences }
      : isPreferencesLike(d.preferences)
        ? normalizePreferences(d.preferences)
        : null;
  if (!preferences) {
    return { ok: false, error: "Backup preferences payload is invalid." };
  }

  if (
    d.sessions !== undefined &&
    (!d.sessions ||
      typeof d.sessions !== "object" ||
      (d.sessions as { version?: unknown }).version !== 1)
  ) {
    return { ok: false, error: "Backup sessions payload is invalid." };
  }
  const sessions = normalizeSessionsState(
    d.sessions,
    preferences.currentEvent,
    obj.exportedAt,
  );

  if (d.favorites !== undefined && !Array.isArray(d.favorites)) {
    return { ok: false, error: "Backup favorites must be an array." };
  }
  const favorites = normalizeFavorites(
    { version: 1, caseIds: d.favorites ?? [] },
    VALID_CASE_IDS,
  );

  if (
    d.importedFavorites !== undefined &&
    !Array.isArray(d.importedFavorites)
  ) {
    return {
      ok: false,
      error: "Backup imported favorites must be an array.",
    };
  }
  const importedFavorites = Array.isArray(d.importedFavorites)
    ? [
        ...new Set(
          d.importedFavorites.filter(
            (x): x is string =>
              typeof x === "string" && x.startsWith("import-logiqx-"),
          ),
        ),
      ]
    : [];

  const executionSelection =
    d.executionSelection === undefined || d.executionSelection === null
      ? null
      : normalizeExecutionSelection(d.executionSelection);
  if (
    d.executionSelection !== undefined &&
    d.executionSelection !== null &&
    !executionSelection
  ) {
    return { ok: false, error: "Backup execution selection is invalid." };
  }

  if (
    d.practiceSessions !== undefined &&
    !Array.isArray(d.practiceSessions)
  ) {
    return {
      ok: false,
      error: "Backup practice sessions must be an array.",
    };
  }
  const practiceSessions: Session[] = [];
  const seenPracticeIds = new Set<string>();
  for (let i = 0; i < (d.practiceSessions ?? []).length; i++) {
    const item = (d.practiceSessions as unknown[])[i];
    if (!isSession(item)) {
      return {
        ok: false,
        error: `Invalid practice session record at index ${i}.`,
      };
    }
    if (seenPracticeIds.has(item.id)) {
      return {
        ok: false,
        error: `Duplicate practice session ID "${item.id}" in backup.`,
      };
    }
    seenPracticeIds.add(item.id);
    practiceSessions.push(item);
  }

  const practiceLatestId =
    typeof d.practiceLatestId === "string" && d.practiceLatestId.length > 0
      ? seenPracticeIds.has(d.practiceLatestId)
        ? d.practiceLatestId
        : null
      : d.practiceLatestId === null || d.practiceLatestId === undefined
        ? null
        : undefined;
  if (practiceLatestId === undefined) {
    return { ok: false, error: "Backup practiceLatestId is invalid." };
  }

  if (
    d.executionAttempts !== undefined &&
    !Array.isArray(d.executionAttempts)
  ) {
    return {
      ok: false,
      error: "Backup execution attempts must be an array.",
    };
  }
  const executionAttempts: ExecutionAttempt[] = [];
  const seenAttemptIds = new Set<string>();
  for (let i = 0; i < (d.executionAttempts ?? []).length; i++) {
    const item = (d.executionAttempts as unknown[])[i];
    if (!isAttempt(item)) {
      return {
        ok: false,
        error: `Invalid execution attempt record at index ${i}.`,
      };
    }
    if (seenAttemptIds.has(item.id)) {
      return {
        ok: false,
        error: `Duplicate execution attempt ID "${item.id}" in backup.`,
      };
    }
    seenAttemptIds.add(item.id);
    executionAttempts.push(item);
  }

  if (d.challenges !== undefined && !Array.isArray(d.challenges)) {
    return { ok: false, error: "Backup challenges must be an array." };
  }
  const challenges: Entry[] = [];
  const seenChallengeIds = new Set<string>();
  for (let i = 0; i < (d.challenges ?? []).length; i++) {
    const item = (d.challenges as unknown[])[i];
    if (!isEntry(item)) {
      return { ok: false, error: `Invalid challenge entry at index ${i}.` };
    }
    if (hasUnconfirmedChallengeAttempt(item)) {
      return {
        ok: false,
        error: `Challenge "${item.definition.id}" contains an unconfirmed active attempt and cannot be imported.`,
      };
    }
    if (seenChallengeIds.has(item.definition.id)) {
      return {
        ok: false,
        error: `Duplicate challenge ID "${item.definition.id}" in backup.`,
      };
    }
    seenChallengeIds.add(item.definition.id);
    challenges.push(item);
  }

  if (d.battles !== undefined && !Array.isArray(d.battles)) {
    return { ok: false, error: "Backup battles must be an array." };
  }
  const battles: CompletedBattleRecord[] = [];
  const seenBattleIds = new Set<string>();
  for (let i = 0; i < (d.battles ?? []).length; i++) {
    const item = (d.battles as unknown[])[i];
    if (!isCompletedBattleRecord(item)) {
      return { ok: false, error: `Invalid battle record at index ${i}.` };
    }
    if (seenBattleIds.has(item.matchId)) {
      return {
        ok: false,
        error: `Duplicate battle ID "${item.matchId}" in backup.`,
      };
    }
    seenBattleIds.add(item.matchId);
    battles.push(item);
  }

  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: obj.exportedAt,
      data: {
        solves,
        sessions,
        preferences,
        favorites,
        importedFavorites,
        executionSelection,
        practiceSessions,
        practiceLatestId,
        executionAttempts,
        challenges,
        battles,
      },
    },
  };
}

function isPreferencesLike(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value as { version?: unknown }).version === 1
  );
}

export function writeImportedFavorites(
  storage: Pick<Storage, "setItem">,
  ids: readonly string[],
): void {
  storage.setItem(IMPORTED_FAVORITES_KEY, JSON.stringify(ids));
}

export function writeFavorites(
  storage: Pick<Storage, "setItem">,
  ids: readonly string[],
): void {
  storage.setItem(
    favoritesKey,
    JSON.stringify({ version: 1, caseIds: ids }),
  );
}

export function writePreferences(
  storage: Pick<Storage, "setItem">,
  prefs: Preferences,
): void {
  storage.setItem(preferencesKey, JSON.stringify(prefs));
}

export function writeExecutionSelection(
  storage: Pick<Storage, "setItem">,
  selection: ExecutionSelectionRecord,
): void {
  storage.setItem(EXECUTION_SELECTION_KEY, JSON.stringify(selection));
}

export { writeSessionsState, readSessionsState, sessionsKey };
