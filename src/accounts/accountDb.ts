import { entityKey, fromSessionDto } from "./dto";
import { defaultSessionId } from "../data/solves";
import { DEFAULT_SESSION_NAME } from "../data/sessions";
import type {
  AccountSyncMeta,
  CanonicalRecord,
  EntityRecord,
  FieldVersions,
  ImportManifest,
  OutboxOperation,
  SyncEntityKind,
  SyncMutation,
} from "./types";

const DB_PREFIX = "aperm-account-";
const DB_VERSION = 1;

export function accountDbName(accountId: string): string {
  return `${DB_PREFIX}${accountId}`;
}

export interface BatchMutationInput {
  kind: SyncEntityKind;
  entityId: string;
  mutation: SyncMutation;
  payload: Record<string, unknown>;
  fieldPatch?: Record<string, unknown>;
  updatedAt?: number;
}

export interface PullChangeInput {
  kind: SyncEntityKind;
  entityId: string;
  payload: Record<string, unknown>;
  fieldVersions: FieldVersions;
  deleted: boolean;
  revision: number;
}

export interface OutboxAckInput {
  opId: string;
  outcome: "accepted" | "duplicate" | "conflict" | "error";
  fieldVersions?: FieldVersions;
  revision?: number;
  deleted?: boolean;
  canonicalPayload?: Record<string, unknown>;
  reason?: string;
}

function generateOpId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

const openDbs = new Map<string, Promise<IDBDatabase>>();

export function closeAccountDb(accountId: string): void {
  const existing = openDbs.get(accountId);
  openDbs.delete(accountId);
  if (existing) {
    void existing
      .then((db) => {
        try {
          db.close();
        } catch {
          // ignore close errors
        }
      })
      .catch(() => undefined);
  }
}

export function closeAllAccountDbs(): void {
  for (const id of [...openDbs.keys()]) {
    closeAccountDb(id);
  }
}

export async function deleteAccountDb(
  accountId: string,
  maxRetries = 5,
): Promise<void> {
  closeAccountDb(accountId);
  if (typeof indexedDB === "undefined") return;
  const name = accountDbName(accountId);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await new Promise<"done" | "blocked">((resolve, reject) => {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve("done");
      req.onerror = () =>
        reject(req.error ?? new Error(`Failed to delete ${name}`));
      req.onblocked = () => resolve("blocked");
    });
    if (result === "done") return;
    await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
  }
  throw new Error(`Timed out deleting account database ${name} (blocked)`);
}

function openAccountDb(accountId: string): Promise<IDBDatabase> {
  const existing = openDbs.get(accountId);
  if (existing) return existing;

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(accountDbName(accountId), DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("entities")) {
        const s = db.createObjectStore("entities", { keyPath: "key" });
        s.createIndex("kind", "kind");
      }
      if (!db.objectStoreNames.contains("canonical")) {
        const s = db.createObjectStore("canonical", { keyPath: "key" });
        s.createIndex("kind", "kind");
      }
      if (!db.objectStoreNames.contains("outbox")) {
        const s = db.createObjectStore("outbox", { keyPath: "opId" });
        s.createIndex("deviceSeq", "deviceSeq", { unique: true });
        s.createIndex("entityKey", "entityKey");
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        openDbs.delete(accountId);
      };
      resolve(db);
    };
    req.onerror = () => {
      openDbs.delete(accountId);
      reject(req.error ?? new Error("Account database open failed"));
    };
    req.onblocked = () => {
      openDbs.delete(accountId);
      reject(new Error("Account database blocked"));
    };
  });

  openDbs.set(accountId, promise);
  return promise;
}

function idbGet<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAll<T>(
  source: IDBObjectStore | IDBIndex,
  query?: IDBValidKey | IDBKeyRange,
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = query !== undefined ? source.getAll(query) : source.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function replayOutboxOnCanonical(
  canonical: CanonicalRecord | undefined,
  pendingOps: readonly OutboxOperation[],
): EntityRecord | null {
  let payload: Record<string, unknown> = canonical
    ? { ...canonical.payload }
    : {};
  let deleted = canonical ? canonical.deleted : false;
  let updatedAt =
    typeof payload.updatedAt === "number"
      ? payload.updatedAt
      : typeof payload.completedAt === "number"
        ? payload.completedAt
        : 0;
  let kind: SyncEntityKind | undefined = canonical?.kind;
  let entityId: string | undefined = canonical?.entityId;

  const sorted = [...pendingOps].sort((a, b) => a.deviceSeq - b.deviceSeq);
  for (const op of sorted) {
    kind = op.kind;
    entityId = op.entityId;
    updatedAt = op.createdAt;
    if (op.mutation === "delete") {
      deleted = true;
      payload = { ...op.payload };
    } else if (op.mutation === "create") {
      deleted = false;
      payload = { ...op.payload };
    } else {
      deleted = false;
      payload = { ...payload, ...op.payload, ...(op.fieldPatch ?? {}) };
    }
  }

  if (!kind || !entityId) return null;
  return {
    key: entityKey(kind, entityId),
    kind,
    entityId,
    payload,
    deleted,
    updatedAt,
  };
}

export class AccountDatabase {
  constructor(public readonly accountId: string) {}

  async listEntities(
    kind: SyncEntityKind,
    includeDeleted = false,
  ): Promise<EntityRecord[]> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("entities", "readonly");
      const req = tx.objectStore("entities").index("kind").getAll(kind);
      let rows: EntityRecord[] = [];
      req.onsuccess = () => {
        const all = (req.result as EntityRecord[]) ?? [];
        rows = includeDeleted ? all : all.filter((r) => !r.deleted);
      };
      tx.oncomplete = () => resolve(rows);
      tx.onabort = () =>
        reject(tx.error ?? new Error("Account entity read aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Account entity read failed"));
    });
  }

  async getEntity(
    kind: SyncEntityKind,
    entityId: string,
  ): Promise<EntityRecord | undefined> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("entities", "readonly");
      const req = tx.objectStore("entities").get(entityKey(kind, entityId));
      let row: EntityRecord | undefined;
      req.onsuccess = () => {
        row = req.result as EntityRecord | undefined;
      };
      tx.oncomplete = () => resolve(row);
      tx.onabort = () => reject(tx.error ?? new Error("Read aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Read failed"));
    });
  }

  async getCanonical(
    kind: SyncEntityKind,
    entityId: string,
  ): Promise<CanonicalRecord | undefined> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("canonical", "readonly");
      const req = tx.objectStore("canonical").get(entityKey(kind, entityId));
      let row: CanonicalRecord | undefined;
      req.onsuccess = () => {
        row = req.result as CanonicalRecord | undefined;
      };
      tx.oncomplete = () => resolve(row);
      tx.onabort = () => reject(tx.error ?? new Error("Canonical read aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Canonical read failed"));
    });
  }

  async listOutbox(): Promise<OutboxOperation[]> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("outbox", "readonly");
      const req = tx.objectStore("outbox").index("deviceSeq").getAll();
      let ops: OutboxOperation[] = [];
      req.onsuccess = () => {
        ops = (req.result as OutboxOperation[]) ?? [];
      };
      tx.oncomplete = () => resolve(ops);
      tx.onabort = () => reject(tx.error ?? new Error("Outbox read aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Outbox read failed"));
    });
  }

  async getMeta(): Promise<AccountSyncMeta> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("meta", "readonly");
      const req = tx.objectStore("meta").get("sync");
      let meta: AccountSyncMeta = { cursor: 0, deviceSeq: 0 };
      req.onsuccess = () => {
        const found = req.result as { key: string; value: AccountSyncMeta } | undefined;
        if (found?.value) meta = found.value;
      };
      tx.oncomplete = () => resolve(meta);
      tx.onabort = () => reject(tx.error ?? new Error("Meta read aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Meta read failed"));
    });
  }

  async setMetaPatch(patch: Partial<AccountSyncMeta>): Promise<AccountSyncMeta> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("meta", "readwrite");
      const store = tx.objectStore("meta");
      let next: AccountSyncMeta = { cursor: 0, deviceSeq: 0 };
      const req = store.get("sync");
      req.onsuccess = () => {
        const cur =
          (req.result as { key: string; value: AccountSyncMeta } | undefined)
            ?.value ?? { cursor: 0, deviceSeq: 0 };
        next = { ...cur, ...patch };
        store.put({ key: "sync", value: next });
      };
      tx.oncomplete = () => resolve(next);
      tx.onabort = () => reject(tx.error ?? new Error("Meta write aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Meta write failed"));
    });
  }

  async getImportManifest(): Promise<ImportManifest | null> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction("meta", "readonly");
      const req = tx.objectStore("meta").get("importManifest");
      let manifest: ImportManifest | null = null;
      req.onsuccess = () => {
        const found = req.result as
          | { key: string; value: ImportManifest }
          | undefined;
        manifest = found?.value ?? null;
      };
      tx.oncomplete = () => resolve(manifest);
      tx.onabort = () => reject(tx.error ?? new Error("Manifest read aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Manifest read failed"));
    });
  }

  /**
   * Commits working entity state AND immutable pending outbox operations in a
   * single IndexedDB readwrite transaction. Optionally updates importManifest
   * in the exact same transaction for crash-safe resumable imports.
   */
  async commitBatchAndOutbox(
    mutations: readonly BatchMutationInput[],
    options?: { importManifest?: ImportManifest },
  ): Promise<OutboxOperation[]> {
    if (mutations.length === 0 && !options?.importManifest) return [];
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        ["entities", "canonical", "outbox", "meta"],
        "readwrite",
      );
      const entitiesStore = tx.objectStore("entities");
      const canonicalStore = tx.objectStore("canonical");
      const outboxStore = tx.objectStore("outbox");
      const metaStore = tx.objectStore("meta");
      const createdOps: OutboxOperation[] = [];

      void (async () => {
        try {
          const metaRow = await idbGet<{ key: string; value: AccountSyncMeta }>(
            metaStore,
            "sync",
          );
          const meta: AccountSyncMeta = metaRow?.value ?? {
            cursor: 0,
            deviceSeq: 0,
          };
          let seq = meta.deviceSeq;

          // Track predecessors created within this same batch.
          const latestOpByEntity = new Map<string, string>();

          for (const item of mutations) {
            const key = entityKey(item.kind, item.entityId);
            const now = item.updatedAt ?? Date.now();
            const canonical = await idbGet<CanonicalRecord>(canonicalStore, key);
            const existingEntity = await idbGet<EntityRecord>(entitiesStore, key);

            let predecessorOpId = latestOpByEntity.get(key);
            if (!predecessorOpId) {
              const existingOps = await idbGetAll<OutboxOperation>(
                outboxStore.index("entityKey"),
                key,
              );
              if (existingOps.length > 0) {
                existingOps.sort((a, b) => b.deviceSeq - a.deviceSeq);
                predecessorOpId = existingOps[0].opId;
              }
            }

            seq += 1;
            const opId = generateOpId();
            const op: OutboxOperation = {
              opId,
              accountId: this.accountId,
              kind: item.kind,
              entityId: item.entityId,
              entityKey: key,
              mutation: item.mutation,
              payload: { ...item.payload },
              ...(item.fieldPatch ? { fieldPatch: { ...item.fieldPatch } } : {}),
              observedFieldVersions: canonical?.fieldVersions
                ? { ...canonical.fieldVersions }
                : {},
              deviceSeq: seq,
              ...(predecessorOpId ? { predecessorOpId } : {}),
              protocolVersion: 1,
              createdAt: now,
              status: "pending",
            };

            const nextEntity: EntityRecord = {
              key,
              kind: item.kind,
              entityId: item.entityId,
              payload:
                item.mutation === "update" && existingEntity && !existingEntity.deleted
                  ? {
                      ...existingEntity.payload,
                      ...item.payload,
                      ...(item.fieldPatch ?? {}),
                    }
                  : { ...item.payload },
              deleted: item.mutation === "delete",
              updatedAt: now,
            };

            entitiesStore.put(nextEntity);
            outboxStore.put(op);
            latestOpByEntity.set(key, opId);
            createdOps.push(op);
          }

          metaStore.put({
            key: "sync",
            value: { ...meta, deviceSeq: seq },
          });

          if (options?.importManifest) {
            metaStore.put({
              key: "importManifest",
              value: options.importManifest,
            });
          }
        } catch (err) {
          try {
            tx.abort();
          } catch {
            // ignore
          }
          reject(err);
        }
      })();

      tx.oncomplete = () => resolve(createdOps);
      tx.onabort = () =>
        reject(
          tx.error ?? new Error("Atomic account write transaction aborted"),
        );
      tx.onerror = () =>
        reject(tx.error ?? new Error("Atomic account write failed"));
    });
  }

  /**
   * Atomically acknowledges pushed outbox operations, removing accepted/duplicate
   * ops and updating canonical state without advancing the pull cursor.
   */
  async acknowledgeOutboxOps(acks: readonly OutboxAckInput[]): Promise<void> {
    if (acks.length === 0) return;
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        ["outbox", "canonical", "entities"],
        "readwrite",
      );
      const outboxStore = tx.objectStore("outbox");
      const canonicalStore = tx.objectStore("canonical");
      const entitiesStore = tx.objectStore("entities");

      void (async () => {
        try {
          for (const ack of acks) {
            const op = await idbGet<OutboxOperation>(outboxStore, ack.opId);
            if (!op) continue;

            if (ack.outcome === "accepted" || ack.outcome === "duplicate") {
              outboxStore.delete(ack.opId);
              const existingCanonical = await idbGet<CanonicalRecord>(
                canonicalStore,
                op.entityKey,
              );
              const nextCanonical: CanonicalRecord = {
                key: op.entityKey,
                kind: op.kind,
                entityId: op.entityId,
                payload: ack.canonicalPayload ?? { ...op.payload },
                fieldVersions:
                  ack.fieldVersions ?? existingCanonical?.fieldVersions ?? {},
                deleted: ack.deleted ?? op.mutation === "delete",
                revision: ack.revision ?? (existingCanonical?.revision ?? 0) + 1,
              };
              canonicalStore.put(nextCanonical);
            } else if (ack.outcome === "conflict") {
              outboxStore.put({
                ...op,
                status: "paused_conflict",
                conflictReason: ack.reason ?? "Conflict with server state",
                ...(ack.canonicalPayload
                  ? { conflictCanonical: ack.canonicalPayload }
                  : {}),
              });
              if (ack.canonicalPayload) {
                const existingCanonical = await idbGet<CanonicalRecord>(
                  canonicalStore,
                  op.entityKey,
                );
                canonicalStore.put({
                  key: op.entityKey,
                  kind: op.kind,
                  entityId: op.entityId,
                  payload: ack.canonicalPayload,
                  fieldVersions:
                    ack.fieldVersions ?? existingCanonical?.fieldVersions ?? {},
                  deleted: ack.deleted ?? false,
                  revision: ack.revision ?? existingCanonical?.revision ?? 0,
                });
              }
            } else {
              outboxStore.put({
                ...op,
                status: "paused_error",
                lastError: ack.reason ?? "Server rejected operation",
              });
            }
          }

          // Ensure entities reflect canonical + remaining outbox for touched keys.
          const touchedKeys = new Set<string>();
          for (const ack of acks) {
            const op = await idbGet<OutboxOperation>(outboxStore, ack.opId);
            if (op) touchedKeys.add(op.entityKey);
          }
          for (const key of touchedKeys) {
            const canonical = await idbGet<CanonicalRecord>(canonicalStore, key);
            const remaining = await idbGetAll<OutboxOperation>(
              outboxStore.index("entityKey"),
              key,
            );
            const replayed = replayOutboxOnCanonical(canonical, remaining);
            if (replayed) entitiesStore.put(replayed);
          }
        } catch (err) {
          try {
            tx.abort();
          } catch {
            // ignore
          }
          reject(err);
        }
      })();

      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(tx.error ?? new Error("Outbox ack transaction aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Outbox ack failed"));
    });
  }

  /**
   * Atomically applies a bounded pull page to canonical state, replays any
   * still-pending local outbox ops on top so local edits are never lost, and
   * advances the pull cursor & watermark.
   */
  async applyPullPage(
    changes: readonly PullChangeInput[],
    nextCursor: number,
    watermark: number,
  ): Promise<void> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        ["canonical", "entities", "outbox", "meta"],
        "readwrite",
      );
      const canonicalStore = tx.objectStore("canonical");
      const entitiesStore = tx.objectStore("entities");
      const outboxStore = tx.objectStore("outbox");
      const metaStore = tx.objectStore("meta");

      void (async () => {
        try {
          for (const ch of changes) {
            const key = entityKey(ch.kind, ch.entityId);
            const canonical: CanonicalRecord = {
              key,
              kind: ch.kind,
              entityId: ch.entityId,
              payload: { ...ch.payload },
              fieldVersions: { ...ch.fieldVersions },
              deleted: ch.deleted,
              revision: ch.revision,
            };
            canonicalStore.put(canonical);

            const pending = await idbGetAll<OutboxOperation>(
              outboxStore.index("entityKey"),
              key,
            );
            const visible = replayOutboxOnCanonical(canonical, pending);
            if (visible) {
              entitiesStore.put(visible);
            }
          }

          const metaRow = await idbGet<{ key: string; value: AccountSyncMeta }>(
            metaStore,
            "sync",
          );
          const cur: AccountSyncMeta = metaRow?.value ?? {
            cursor: 0,
            deviceSeq: 0,
          };
          metaStore.put({
            key: "sync",
            value: {
              ...cur,
              cursor: Math.max(cur.cursor, nextCursor),
              lastPullWatermark: Math.max(cur.lastPullWatermark ?? 0, watermark),
              lastSyncAt: Date.now(),
              lastSyncError: undefined,
              lastSyncErrorKind: undefined,
            },
          });
        } catch (err) {
          try {
            tx.abort();
          } catch {
            // ignore
          }
          reject(err);
        }
      })();

      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(tx.error ?? new Error("Pull page transaction aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("Pull page failed"));
    });
  }

  /**
   * Devices can independently create the same built-in session. Its identity
   * (including the session ID that solves refer to) is already on the server.
   * Only discard the redundant create, never a rename, archive, or solve.
   */
  async reconcileDuplicateSessions(): Promise<boolean> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["outbox", "canonical", "entities"], "readwrite");
      const outbox = tx.objectStore("outbox");
      const canonical = tx.objectStore("canonical");
      const entities = tx.objectStore("entities");
      let changed = false;
      tx.oncomplete = () => resolve(changed);
      tx.onabort = () => reject(tx.error ?? new Error("Session reconciliation aborted"));
      void (async () => {
        const ops = await idbGetAll<OutboxOperation>(outbox);
        for (const op of ops) {
          if (op.kind !== "session" || op.mutation !== "create" || op.status !== "paused_conflict" ||
              op.conflictReason !== "Conflicting content for existing entity ID" ||
              ops.some(other => other.opId !== op.opId && other.entityKey === op.entityKey)) continue;
          const server = await idbGet<CanonicalRecord>(canonical, op.entityKey);
          if (!server || server.deleted) continue;
          const local = fromSessionDto(op.payload);
          const remote = fromSessionDto(server.payload);
          if (!local || !remote || local.id !== op.entityId || remote.id !== local.id ||
              local.eventId !== remote.eventId || local.id !== defaultSessionId(local.eventId) ||
              !local.isDefault || !remote.isDefault || local.archived || remote.archived ||
              local.name !== DEFAULT_SESSION_NAME || remote.name !== local.name) continue;
          const visible = replayOutboxOnCanonical(server, []);
          if (!visible) continue;
          outbox.delete(op.opId);
          entities.put(visible);
          changed = true;
        }
      })().catch(err => {
        tx.abort();
        reject(err);
      });
    });
  }

  /**
   * Resolves a conflicted outbox op either by discarding the local op
   * (accepting canonical) or rebasing it onto the latest canonical field versions.
   */
  async resolveOutboxConflict(
    opId: string,
    action: "accept_server" | "reapply_local",
  ): Promise<void> {
    const db = await openAccountDb(this.accountId);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        ["outbox", "canonical", "entities"],
        "readwrite",
      );
      const outboxStore = tx.objectStore("outbox");
      const canonicalStore = tx.objectStore("canonical");
      const entitiesStore = tx.objectStore("entities");

      void (async () => {
        try {
          const op = await idbGet<OutboxOperation>(outboxStore, opId);
          if (!op) return;
          const canonical = await idbGet<CanonicalRecord>(
            canonicalStore,
            op.entityKey,
          );

          if (action === "accept_server") {
            outboxStore.delete(opId);
            const remaining = await idbGetAll<OutboxOperation>(
              outboxStore.index("entityKey"),
              op.entityKey,
            );
            const filtered = remaining.filter((r) => r.opId !== opId);
            const visible = replayOutboxOnCanonical(canonical, filtered);
            if (visible) {
              entitiesStore.put(visible);
            } else {
              entitiesStore.delete(op.entityKey);
            }
          } else {
            const newOpId = generateOpId();
            outboxStore.delete(opId);
            outboxStore.put({
              ...op,
              opId: newOpId,
              observedFieldVersions: canonical?.fieldVersions
                ? { ...canonical.fieldVersions }
                : {},
              status: "pending",
              conflictReason: undefined,
              conflictCanonical: undefined,
              lastError: undefined,
            });
            const remaining = await idbGetAll<OutboxOperation>(
              outboxStore.index("entityKey"),
              op.entityKey,
            );
            const visible = replayOutboxOnCanonical(
              canonical,
              remaining.filter((r) => r.opId !== opId).concat({
                ...op,
                opId: newOpId,
                status: "pending",
              }),
            );
            if (visible) entitiesStore.put(visible);
          }
        } catch (err) {
          try {
            tx.abort();
          } catch {
            // ignore
          }
          reject(err);
        }
      })();

      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(tx.error ?? new Error("Conflict resolution aborted"));
      tx.onerror = () =>
        reject(tx.error ?? new Error("Conflict resolution failed"));
    });
  }
}
