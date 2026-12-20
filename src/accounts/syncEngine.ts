import { AccountDatabase, type OutboxAckInput, type PullChangeInput } from "./accountDb";
import type { ScopeController } from "./scopeManager";
import { getSupabaseClient, isAccountSyncConfigured } from "./supabaseClient";
import type { AccountScope, AccountSyncMeta, OutboxOperation } from "./types";

export interface SyncStatusSnapshot {
  state: "guest" | "synced" | "pending" | "offline" | "needs_attention";
  label: string;
  pendingCount: number;
  conflictedCount: number;
  errorMessage?: string;
  canRetry?: boolean;
  lastSyncAt?: number;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? "*"}*@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

export function computeSyncStatus(
  scope: AccountScope,
  outbox: readonly OutboxOperation[],
  meta: AccountSyncMeta,
  isOnline: boolean,
): SyncStatusSnapshot {
  if (scope.kind === "guest") {
    return {
      state: "guest",
      label: "On this device",
      pendingCount: 0,
      conflictedCount: 0,
    };
  }

  const pendingCount = outbox.filter((o) => o.status === "pending").length;
  const conflictedCount = outbox.filter(
    (o) => o.status === "paused_conflict",
  ).length;
  const erroredCount = outbox.filter((o) => o.status === "paused_error").length;

  if (!isOnline) {
    return {
      state: "offline",
      label:
        pendingCount > 0
          ? `Offline · ${pendingCount} waiting`
          : "Offline",
      pendingCount,
      conflictedCount,
      lastSyncAt: meta.lastSyncAt,
    };
  }

  if (conflictedCount > 0 || erroredCount > 0 || meta.lastSyncError) {
    return {
      state: "needs_attention",
      label: "Needs attention",
      pendingCount,
      conflictedCount,
      canRetry: meta.lastSyncErrorKind === "network",
      errorMessage:
        meta.lastSyncError ??
        (conflictedCount > 0
          ? `${conflictedCount} ${conflictedCount === 1 ? "change has" : "changes have"} a different saved version.`
          : "One or more changes could not sync."),
      lastSyncAt: meta.lastSyncAt,
    };
  }

  if (pendingCount > 0) {
    return {
      state: "pending",
      label: `${pendingCount} ${pendingCount === 1 ? "change" : "changes"} waiting`,
      pendingCount,
      conflictedCount: 0,
      lastSyncAt: meta.lastSyncAt,
    };
  }

  if (meta.lastPullWatermark !== undefined) {
    return {
      state: "synced",
      label: "Synced",
      pendingCount: 0,
      conflictedCount: 0,
      lastSyncAt: meta.lastSyncAt,
    };
  }

  return {
    state: "pending",
    label: "Syncing…",
    pendingCount: 0,
    conflictedCount: 0,
    lastSyncAt: meta.lastSyncAt,
  };
}

function classifyError(err: unknown): {
  kind: "auth" | "network" | "validation";
  message: string;
} {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err && "message" in err
        ? String((err as { message: unknown }).message)
        : String(err);
  const code =
    typeof err === "object" && err && "code" in err
      ? String((err as { code: unknown }).code)
      : "";

  if (
    code === "28000" ||
    code === "42501" ||
    /jwt|auth|token|session|inactive|deleted/i.test(msg)
  ) {
    return { kind: "auth", message: msg };
  }
  if (/fetch|network|offline|timeout|failed to fetch/i.test(msg)) {
    return { kind: "network", message: "Offline or network unreachable." };
  }
  return { kind: "validation", message: msg };
}

async function withTabLock<T>(
  lockName: string,
  fn: () => Promise<T>,
): Promise<T | null> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(
      lockName,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) return null;
        return fn();
      },
    );
  }
  return fn();
}

export async function runSyncCycle(
  scopeController: ScopeController,
  accountId: string,
  generation: number,
): Promise<{ ok: boolean; changed: boolean }> {
  if (!isAccountSyncConfigured()) return { ok: false, changed: false };
  if (!scopeController.isCurrent(accountId, generation)) {
    return { ok: false, changed: false };
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, changed: false };
  }

  const locked = await withTabLock(`aperm-sync-${accountId}`, async () => {
    if (!scopeController.isCurrent(accountId, generation)) {
      return { ok: false, changed: false };
    }
    const db = new AccountDatabase(accountId);
    const client = await getSupabaseClient();
    if (!scopeController.isCurrent(accountId, generation)) {
      return { ok: false, changed: false };
    }
    let changed = false;

    try {
      const { data: sessionData, error: sessionErr } =
        await client.auth.getSession();
      if (!scopeController.isCurrent(accountId, generation)) {
        return { ok: false, changed: false };
      }

      let session = sessionData.session;
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        !sessionErr &&
        session &&
        typeof session.expires_at === "number" &&
        session.expires_at <= nowSec + 15
      ) {
        const refreshed = await client.auth.refreshSession();
        if (!scopeController.isCurrent(accountId, generation)) {
          return { ok: false, changed: false };
        }
        if (!refreshed.error && refreshed.data.session) {
          session = refreshed.data.session;
        }
      }

      if (sessionErr || !session?.user?.id) {
        await db.setMetaPatch({
          lastSyncError: "Session expired. Sign in again to resume sync.",
          lastSyncErrorKind: "auth",
        });
        return { ok: false, changed: false };
      }

      if (session.user.id !== accountId) {
        await db.setMetaPatch({
          lastSyncError:
            "Signed-in session does not match this device account. Sign out and sign back in.",
          lastSyncErrorKind: "auth",
        });
        return { ok: false, changed: false };
      }

      const { error: ensureErr } = await client.rpc("sync_ensure_account");
      if (ensureErr) throw ensureErr;
      if (!scopeController.isCurrent(accountId, generation)) {
        return { ok: false, changed: false };
      }

      const initialMeta = await db.getMeta();
      const pullPages = async () => {
        let hasMore = true;
        let pageGuard = 0;
        while (hasMore && pageGuard < 50) {
          pageGuard += 1;
          if (!scopeController.isCurrent(accountId, generation)) {
            return false;
          }
          const meta = await db.getMeta();
          const { data, error } = await client.rpc("sync_pull", {
            after_cursor: meta.cursor,
            page_limit: 100,
          });
          if (error) throw error;
          if (!scopeController.isCurrent(accountId, generation)) {
            return false;
          }

          const page = data as {
            watermark: number;
            nextCursor: number;
            hasMore: boolean;
            changes: PullChangeInput[];
          };
          await db.applyPullPage(
            page.changes ?? [],
            page.nextCursor ?? meta.cursor,
            page.watermark ?? meta.lastPullWatermark ?? 0,
          );
          if ((page.changes ?? []).length > 0) changed = true;
          hasMore = Boolean(page.hasMore);
        }
        return true;
      };

      // On first bootstrap on a device, pull canonical server state before pushing.
      if (initialMeta.lastPullWatermark === undefined) {
        const ok = await pullPages();
        if (!ok) return { ok: false, changed };
      }

      // 1. Push pending outbox operations in bounded batches.
      const allOps = await db.listOutbox();
      const pausedIds = new Set(
        allOps.filter((o) => o.status !== "pending").map((o) => o.opId),
      );
      const sendable: OutboxOperation[] = [];
      for (const op of allOps) {
        if (op.status !== "pending") continue;
        if (op.predecessorOpId && pausedIds.has(op.predecessorOpId)) {
          pausedIds.add(op.opId);
          continue;
        }
        sendable.push(op);
      }

      for (let i = 0; i < sendable.length; i += 25) {
        if (!scopeController.isCurrent(accountId, generation)) {
          return { ok: false, changed };
        }
        const batch = sendable.slice(i, i + 25);
        const rpcOps = batch.map((o) => ({
          opId: o.opId,
          kind: o.kind,
          entityId: o.entityId,
          mutation: o.mutation,
          payload: o.payload,
          ...(o.fieldPatch ? { fieldPatch: o.fieldPatch } : {}),
          observedFieldVersions: o.observedFieldVersions,
          ...(o.predecessorOpId ? { predecessorOpId: o.predecessorOpId } : {}),
        }));

        const { data, error } = await client.rpc("sync_push", { ops: rpcOps });
        if (error) throw error;
        if (!scopeController.isCurrent(accountId, generation)) {
          return { ok: false, changed };
        }

        const acks = (Array.isArray(data) ? data : []) as OutboxAckInput[];
        await db.acknowledgeOutboxOps(acks);
        changed = true;
      }

      // 2. Pull committed changes in bounded pages from cursor.
      const pullOk = await pullPages();
      if (!pullOk) return { ok: false, changed };

      if (await db.reconcileDuplicateSessions()) changed = true;

      await db.setMetaPatch({
        lastSyncError: undefined,
        lastSyncErrorKind: undefined,
        lastSyncAt: Date.now(),
      });
      return { ok: true, changed };
    } catch (err) {
      if (!scopeController.isCurrent(accountId, generation)) {
        return { ok: false, changed };
      }
      const classified = classifyError(err);
      await db.setMetaPatch({
        lastSyncError: classified.message,
        lastSyncErrorKind: classified.kind,
      });
      return { ok: false, changed };
    }
  });

  return locked ?? { ok: false, changed: false };
}
