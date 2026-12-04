export type SyncEntityKind =
  | "solve"
  | "session"
  | "favorite"
  | "practice"
  | "execution";

export type SyncMutation = "create" | "update" | "delete";

export type FieldVersions = Record<string, number>;

export type AccountScope =
  | { kind: "guest" }
  | {
      kind: "account";
      accountId: string;
      email: string;
      displayName?: string;
      createdAt?: string;
      generation: number;
    };

export type OutboxStatus = "pending" | "paused_conflict" | "paused_error";

export interface OutboxOperation {
  opId: string;
  accountId: string;
  kind: SyncEntityKind;
  entityId: string;
  entityKey: string;
  mutation: SyncMutation;
  payload: Record<string, unknown>;
  fieldPatch?: Record<string, unknown>;
  observedFieldVersions: FieldVersions;
  deviceSeq: number;
  predecessorOpId?: string;
  protocolVersion: 1;
  createdAt: number;
  status: OutboxStatus;
  conflictReason?: string;
  conflictCanonical?: Record<string, unknown>;
  lastError?: string;
}

export interface EntityRecord {
  key: string;
  kind: SyncEntityKind;
  entityId: string;
  payload: Record<string, unknown>;
  deleted: boolean;
  updatedAt: number;
}

export interface CanonicalRecord {
  key: string;
  kind: SyncEntityKind;
  entityId: string;
  payload: Record<string, unknown>;
  fieldVersions: FieldVersions;
  deleted: boolean;
  revision: number;
}

export type ImportCategory =
  | "solves"
  | "sessions"
  | "favorites"
  | "practice"
  | "execution";

export interface ImportCategorySummary {
  category: ImportCategory;
  label: string;
  eligibleCount: number;
}

export interface ImportPreview {
  categories: ImportCategorySummary[];
  totalEligible: number;
  excludedCategories: string[];
}

export interface ImportQuarantineItem {
  kind: SyncEntityKind;
  entityId: string;
  reason: string;
}

export interface ImportManifest {
  version: 1;
  accountId: string;
  selectedCategories: ImportCategory[];
  status: "in_progress" | "completed" | "failed";
  processedKeys: string[];
  importedCount: number;
  skippedIdentical: number;
  skippedTombstones: number;
  quarantined: ImportQuarantineItem[];
  startedAt: number;
  completedAt?: number;
}

export interface TransitionMarker {
  state: "signing_out" | "switching";
  accountId: string;
  targetAccountId?: string;
  generation: number;
  startedAt: number;
}

export interface AccountSyncMeta {
  cursor: number;
  deviceSeq: number;
  lastSyncAt?: number;
  lastPullWatermark?: number;
  lastSyncError?: string;
  lastSyncErrorKind?: "auth" | "network" | "validation" | "conflict";
}
