import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AccountDatabase } from "./accountDb";
import {
  executeGuestImport,
  previewGuestImport,
} from "./guestImport";
import {
  completePendingTransitionIfAny,
  isIdentityChangeBlocked,
  ScopeController,
  type ActivityLockState,
} from "./scopeManager";
import {
  getSupabaseClient,
  isAccountSyncConfigured,
} from "./supabaseClient";
import {
  computeSyncStatus,
  runSyncCycle,
  type SyncStatusSnapshot,
} from "./syncEngine";
import type {
  AccountScope,
  ImportCategory,
  ImportManifest,
  ImportPreview,
  OutboxOperation,
} from "./types";

export type SignOutMode = "sync_first" | "export_then_remove" | "discard";

export interface AccountContextValue {
  bootReady: boolean;
  configured: boolean;
  scope: AccountScope;
  syncStatus: SyncStatusSnapshot;
  outboxOps: OutboxOperation[];
  dataVersion: number;
  syncNow: () => Promise<boolean>;
  notifyLocalWrite: () => void;
  sendOtp: (email: string) => Promise<void>;
  verifyOtp: (email: string, token: string) => Promise<void>;
  signOut: (
    mode: SignOutMode,
    lockState?: ActivityLockState,
  ) => Promise<{ ok: boolean; error?: string }>;
  exportAccountBackup: () => Promise<{
    json: string;
    filename: string;
    reflectsServer: boolean;
    pendingCount: number;
    conflictedCount: number;
  }>;
  deleteCloudAccount: (
    lockState?: ActivityLockState,
  ) => Promise<{ ok: boolean; error?: string }>;
  previewImport: () => Promise<ImportPreview>;
  runImport: (categories: readonly ImportCategory[]) => Promise<ImportManifest>;
  resolveConflict: (
    opId: string,
    action: "accept_server" | "reapply_local",
  ) => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function useOptionalAccount(): AccountContextValue | null {
  return useContext(AccountContext);
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const controllerRef = useRef<ScopeController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new ScopeController();
  }
  const controller = controllerRef.current;

  const [bootReady, setBootReady] = useState(false);
  const [scope, setScope] = useState<AccountScope>(() => controller.getScope());
  const [outboxOps, setOutboxOps] = useState<OutboxOperation[]>([]);
  const [dataVersion, setDataVersion] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot>(() =>
    computeSyncStatus(controller.getScope(), [], { cursor: 0, deviceSeq: 0 }, true),
  );

  const backoffRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const refreshStatus = useCallback(
    async (targetScope: AccountScope) => {
      if (targetScope.kind === "guest") {
        setOutboxOps([]);
        setSyncStatus(
          computeSyncStatus(targetScope, [], { cursor: 0, deviceSeq: 0 }, isOnline),
        );
        return;
      }
      try {
        const db = new AccountDatabase(targetScope.accountId);
        const [ops, meta] = await Promise.all([db.listOutbox(), db.getMeta()]);
        if (!controller.isCurrent(targetScope.accountId, targetScope.generation)) {
          return;
        }
        setOutboxOps(ops);
        setSyncStatus(computeSyncStatus(targetScope, ops, meta, isOnline));
      } catch {
        // ignore read error during transition
      }
    },
    [controller, isOnline],
  );

  const syncNow = useCallback(async (): Promise<boolean> => {
    const current = controller.getScope();
    if (current.kind !== "account" || !isAccountSyncConfigured()) return false;
    const res = await runSyncCycle(
      controller,
      current.accountId,
      current.generation,
    );
    if (!controller.isCurrent(current.accountId, current.generation)) {
      return false;
    }
    await refreshStatus(current);
    if (res.changed) {
      setDataVersion((v) => v + 1);
    }
    if (res.ok) {
      backoffRef.current = 0;
    } else if (typeof navigator === "undefined" || navigator.onLine) {
      const attempt = Math.min(backoffRef.current + 1, 5);
      backoffRef.current = attempt;
      const delay = Math.min(30000, 1000 * 2 ** attempt) + Math.random() * 500;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void syncNow();
      }, delay);
    }
    return res.ok;
  }, [controller, refreshStatus]);

  useEffect(() => {
    let active = true;
    void completePendingTransitionIfAny().then((recovered) => {
      if (!active) return;
      if (recovered && controller.getScope().kind === "account") {
        setScope(controller.getScope());
      }
      setBootReady(true);
      void refreshStatus(controller.getScope());
      if (controller.getScope().kind === "account") {
        void syncNow();
      }
    });

    const unsub = controller.subscribe((next) => {
      setScope(next);
      setDataVersion((v) => v + 1);
      void refreshStatus(next);
    });

    const onOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const onOffline = () => setIsOnline(false);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void syncNow();
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      active = false;
      unsub();
      if (timerRef.current) window.clearTimeout(timerRef.current);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVis);
      controller.destroy();
    };
  }, [controller, refreshStatus, syncNow]);

  useEffect(() => {
    void refreshStatus(scope);
  }, [scope, isOnline, refreshStatus]);

  const notifyLocalWrite = useCallback(() => {
    const current = controller.getScope();
    void refreshStatus(current);
    if (current.kind === "account") {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void syncNow();
      }, 250);
    }
  }, [controller, refreshStatus, syncNow]);

  const sendOtp = useCallback(async (email: string) => {
    const client = await getSupabaseClient();
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
    });
    if (error) throw error;
  }, []);

  const verifyOtp = useCallback(
    async (email: string, token: string) => {
      const client = await getSupabaseClient();
      const { data, error } = await client.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: "email",
      });
      if (error) throw error;
      const user = data.user;
      if (!user?.id) {
        throw new Error("Verification succeeded without an account ID.");
      }

      // If switching from another account, run full fenced teardown first.
      const current = controller.getScope();
      if (current.kind === "account" && current.accountId !== user.id) {
        await controller.teardownToGuest();
      }

      const nextScope = controller.enterAccount(
        user.id,
        user.email ?? email.trim(),
      );
      await runSyncCycle(
        controller,
        user.id,
        nextScope.kind === "account" ? nextScope.generation : 0,
      );
      await refreshStatus(controller.getScope());
      setDataVersion((v) => v + 1);
    },
    [controller, refreshStatus],
  );

  const exportAccountBackup = useCallback(async () => {
    const current = controller.getScope();
    if (current.kind !== "account") {
      throw new Error("Not signed in.");
    }
    const db = new AccountDatabase(current.accountId);
    const [solves, sessions, favorites, practice, execution, ops, meta] =
      await Promise.all([
        db.listEntities("solve"),
        db.listEntities("session"),
        db.listEntities("favorite"),
        db.listEntities("practice"),
        db.listEntities("execution"),
        db.listOutbox(),
        db.getMeta(),
      ]);

    const pendingCount = ops.filter((o) => o.status === "pending").length;
    const conflictedCount = ops.filter(
      (o) => o.status === "paused_conflict",
    ).length;
    const reflectsServer =
      pendingCount === 0 &&
      conflictedCount === 0 &&
      meta.lastPullWatermark !== undefined;

    const payload = {
      version: 1,
      kind: "aperm-account-export",
      exportedAt: new Date().toISOString(),
      accountId: current.accountId,
      reflectsServer,
      pendingCount,
      conflictedCount,
      cursor: meta.cursor,
      solves: solves.map((r) => r.payload),
      sessions: sessions.map((r) => r.payload),
      favorites: favorites.map((r) => r.payload),
      practice: practice.map((r) => r.payload),
      execution: execution.map((r) => r.payload),
      pendingOutbox: ops,
    };

    const date = new Date().toISOString().slice(0, 10);
    return {
      json: JSON.stringify(payload, null, 2),
      filename: `aperm-account-export-${date}.json`,
      reflectsServer,
      pendingCount,
      conflictedCount,
    };
  }, [controller]);

  const signOut = useCallback(
    async (
      mode: SignOutMode,
      lockState?: ActivityLockState,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (lockState) {
        const blocked = isIdentityChangeBlocked(lockState);
        if (blocked) return { ok: false, error: blocked };
      }

      if (mode === "sync_first") {
        const synced = await syncNow();
        if (!synced) {
          return {
            ok: false,
            error:
              "Could not sync all pending changes. Export pending work or discard changes to sign out.",
          };
        }
      }

      await controller.teardownToGuest({
        remoteSignOut: async () => {
          if (!isAccountSyncConfigured()) return;
          const client = await getSupabaseClient();
          await client.auth.signOut({ scope: "local" });
        },
      });
      return { ok: true };
    },
    [controller, syncNow],
  );

  const deleteCloudAccount = useCallback(
    async (
      lockState?: ActivityLockState,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (lockState) {
        const blocked = isIdentityChangeBlocked(lockState);
        if (blocked) return { ok: false, error: blocked };
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return {
          ok: false,
          error: "Account deletion requires an active connection.",
        };
      }
      try {
        const client = await getSupabaseClient();
        const { error } = await client.rpc("sync_begin_delete");
        if (error) throw error;
        await controller.teardownToGuest({
          remoteSignOut: async () => {
            await client.auth.signOut({ scope: "local" });
          },
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Could not delete cloud account.",
        };
      }
    },
    [controller],
  );

  const previewImport = useCallback(() => previewGuestImport(), []);

  const runImport = useCallback(
    async (categories: readonly ImportCategory[]) => {
      const current = controller.getScope();
      if (current.kind !== "account") {
        throw new Error("Sign in before importing guest records.");
      }
      const manifest = await executeGuestImport(current.accountId, categories);
      setDataVersion((v) => v + 1);
      await refreshStatus(current);
      void syncNow();
      return manifest;
    },
    [controller, refreshStatus, syncNow],
  );

  const resolveConflict = useCallback(
    async (opId: string, action: "accept_server" | "reapply_local") => {
      const current = controller.getScope();
      if (current.kind !== "account") return;
      const db = new AccountDatabase(current.accountId);
      await db.resolveOutboxConflict(opId, action);
      setDataVersion((v) => v + 1);
      await refreshStatus(current);
      if (action === "reapply_local") {
        void syncNow();
      }
    },
    [controller, refreshStatus, syncNow],
  );

  const value = useMemo<AccountContextValue>(
    () => ({
      bootReady,
      configured: isAccountSyncConfigured(),
      scope,
      syncStatus,
      outboxOps,
      dataVersion,
      syncNow,
      notifyLocalWrite,
      sendOtp,
      verifyOtp,
      signOut,
      exportAccountBackup,
      deleteCloudAccount,
      previewImport,
      runImport,
      resolveConflict,
    }),
    [
      bootReady,
      scope,
      syncStatus,
      outboxOps,
      dataVersion,
      syncNow,
      notifyLocalWrite,
      sendOtp,
      verifyOtp,
      signOut,
      exportAccountBackup,
      deleteCloudAccount,
      previewImport,
      runImport,
      resolveConflict,
    ],
  );

  return (
    <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
  );
}
