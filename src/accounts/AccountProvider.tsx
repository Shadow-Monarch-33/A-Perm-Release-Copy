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
import { normalizeLoginIdentifier } from "./loginIdentifier";
import {
  executeGuestImport,
  previewGuestImport,
} from "./guestImport";
import {
  buildCleanPostOAuthUrl,
  buildOAuthRedirectUrl,
  parseOAuthCallbackParams,
} from "./oauthCallback";
import {
  completePendingTransitionIfAny,
  isIdentityChangeBlocked,
  ScopeController,
  type ActivityLockState,
} from "./scopeManager";
import {
  createEphemeralSupabaseClient,
  getConfiguredOAuthProviders,
  getSupabaseClient,
  isAccountSyncConfigured,
  type OAuthProviderId,
} from "./supabaseClient";
import { clearCachedProfileScope } from "../v3/me/profileStorage";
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

export type SignOutMode = "if_clean" | "sync_first" | "export_then_remove" | "discard";
type SignOutResult = { ok: boolean; error?: string; hasUnsyncedChanges?: boolean };

export function extractPrivateDisplayName(
  meta: Record<string, unknown> | null | undefined,
): string {
  if (!meta || typeof meta !== "object") return "";
  if (typeof meta.display_name === "string") {
    return meta.display_name.trim().slice(0, 60);
  }
  const fallback = meta.full_name ?? meta.name;
  return typeof fallback === "string" ? fallback.trim().slice(0, 60) : "";
}

export interface AccountContextValue {
  bootReady: boolean;
  configured: boolean;
  oauthProviders: Record<OAuthProviderId, boolean>;
  oauthNotice: string;
  oauthError: string;
  clearOAuthFeedback: () => void;
  scope: AccountScope;
  syncStatus: SyncStatusSnapshot;
  outboxOps: OutboxOperation[];
  dataVersion: number;
  syncNow: () => Promise<boolean>;
  notifyLocalWrite: () => void;
  sendOtp: (
    email: string,
    options?: { shouldCreateUser?: boolean },
  ) => Promise<void>;
  verifyOtp: (email: string, token: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string, username: string, displayName: string) => Promise<void>;
  verifySignUpOtp: (email: string, token: string) => Promise<void>;
  resendSignUpOtp: (email: string) => Promise<void>;
  signInWithPassword: (identifier: string, password: string, expectedAccountId?: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  verifyRecoveryAndSetPassword: (
    email: string,
    token: string,
    newPassword: string,
  ) => Promise<void>;
  signInWithOAuth: (provider: OAuthProviderId) => Promise<void>;
  updateDisplayName: (displayName: string) => Promise<string>;
  signOut: (
    mode: SignOutMode,
    lockState?: ActivityLockState,
  ) => Promise<SignOutResult>;
  exportAccountBackup: () => Promise<{
    json: string;
    filename: string;
    reflectsServer: boolean;
    pendingCount: number;
    conflictedCount: number;
  }>;
  sendDeleteOtp: () => Promise<void>;
  deleteCloudAccount: (
    otpCode: string,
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
  const [oauthNotice, setOauthNotice] = useState("");
  const [oauthError, setOauthError] = useState("");
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot>(() =>
    computeSyncStatus(controller.getScope(), [], { cursor: 0, deviceSeq: 0 }, true),
  );

  const oauthProviders = useMemo(() => getConfiguredOAuthProviders(), []);
  const backoffRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const clearOAuthFeedback = useCallback(() => {
    setOauthNotice("");
    setOauthError("");
  }, []);

  const refreshStatus = useCallback(
    async (targetScope: AccountScope) => {
      if (targetScope.kind === "guest") {
        setOutboxOps([]);
        setSyncStatus(
          computeSyncStatus(
            targetScope,
            [],
            { cursor: 0, deviceSeq: 0 },
            isOnlineRef.current,
          ),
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
        setSyncStatus(
          computeSyncStatus(targetScope, ops, meta, isOnlineRef.current),
        );
      } catch {
        // ignore read error during transition
      }
    },
    [controller],
  );

  const syncNow = useCallback(async (): Promise<boolean> => {
    const current = controller.getScope();
    if (current.kind !== "account" || !isAccountSyncConfigured()) return false;
    const { accountId, generation } = current;
    const res = await runSyncCycle(controller, accountId, generation);
    if (!controller.isCurrent(accountId, generation)) {
      return false;
    }
    await refreshStatus(current);
    if (!controller.isCurrent(accountId, generation)) {
      return false;
    }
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
        if (controller.isCurrent(accountId, generation)) {
          void syncNow();
        }
      }, delay);
    }
    return res.ok;
  }, [controller, refreshStatus]);

  const syncNowRef = useRef(syncNow);
  syncNowRef.current = syncNow;
  const refreshStatusRef = useRef(refreshStatus);
  refreshStatusRef.current = refreshStatus;

  // Dedicated controller lifecycle: never tear down BroadcastChannel on state/network changes.
  useEffect(() => {
    controller.connect();
    const unsub = controller.subscribe((next) => {
      setScope(next);
      setDataVersion((v) => v + 1);
      void refreshStatusRef.current(next);
    });
    return () => {
      unsub();
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      controller.destroy();
    };
  }, [controller]);

  // Boot recovery, OAuth PKCE callback exchange, and network/visibility listeners.
  useEffect(() => {
    let active = true;

    const boot = async () => {
      const recovered = await completePendingTransitionIfAny();
      if (!active) return;
      if (recovered && controller.getScope().kind === "account") {
        setScope(controller.getScope());
      }

      if (
        typeof window !== "undefined" &&
        isAccountSyncConfigured()
      ) {
        const cb = parseOAuthCallbackParams(window.location.search);
        if (cb.isCallback) {
          const cleanUrl = buildCleanPostOAuthUrl(window.location);
          window.history.replaceState(null, "", cleanUrl);

          if (cb.error) {
            setOauthError(
              cb.errorDescription || "Sign-in was cancelled or could not be completed.",
            );
          } else if (cb.code) {
            try {
              const client = await getSupabaseClient();
              const { data, error } = await client.auth.exchangeCodeForSession(
                cb.code,
              );
              if (error || !data.user?.id) {
                setOauthError(
                  "Could not complete sign-in. Please try again.",
                );
              } else {
                const current = controller.getScope();
                if (
                  current.kind === "account" &&
                  current.accountId !== data.user.id
                ) {
                  await controller.teardownToGuest();
                }
                if (!active) return;
                const nextScope = controller.enterAccount(
                  data.user.id,
                  data.user.email ?? "",
                  extractPrivateDisplayName(data.user.user_metadata),
                  data.user.created_at,
                );
                if (nextScope.kind === "account") {
                  await runSyncCycle(
                    controller,
                    nextScope.accountId,
                    nextScope.generation,
                  );
                }
                setOauthNotice("Signed in and synced.");
              }
            } catch {
              setOauthError("Could not complete sign-in. Please try again.");
            }
          }
        }
      }

      if (!active) return;
      setBootReady(true);
      const activeScope = controller.getScope();
      void refreshStatusRef.current(activeScope);
      if (activeScope.kind === "account") {
        void syncNowRef.current();
        if (isAccountSyncConfigured()) {
          const { accountId, generation } = activeScope;
          void getSupabaseClient()
            .then((client) => client.auth.getUser())
            .then(({ data, error }) => {
              if (!active || error || !data.user?.id) return;
              if (
                data.user.id === accountId &&
                controller.isCurrent(accountId, generation)
              ) {
                controller.updateDisplayName(
                  accountId,
                  generation,
                  extractPrivateDisplayName(data.user.user_metadata),
                  data.user.created_at,
                );
              }
            })
            .catch(() => {});
        }
      }
    };

    void boot();

    const onOnline = () => {
      setIsOnline(true);
      isOnlineRef.current = true;
      void syncNowRef.current();
    };
    const onOffline = () => {
      setIsOnline(false);
      isOnlineRef.current = false;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void syncNowRef.current();
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [controller]);

  useEffect(() => {
    void refreshStatus(scope);
  }, [scope, isOnline, refreshStatus]);

  const notifyLocalWrite = useCallback(() => {
    const current = controller.getScope();
    void refreshStatus(current);
    if (current.kind === "account") {
      const { accountId, generation } = current;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        if (controller.isCurrent(accountId, generation)) {
          void syncNow();
        }
      }, 250);
    }
  }, [controller, refreshStatus, syncNow]);

  const sendOtp = useCallback(
    async (email: string, options?: { shouldCreateUser?: boolean }) => {
      const client = await getSupabaseClient();
      const shouldCreateUser = options?.shouldCreateUser ?? true;
      const { error } = await client.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser,
        },
      });
      if (error) {
        // Avoid user enumeration on login when shouldCreateUser is false.
        if (
          !shouldCreateUser &&
          /signups not allowed|user not found|not allowed/i.test(error.message)
        ) {
          return;
        }
        throw error;
      }
    },
    [],
  );

  const enterVerifiedSession = useCallback(
    async (userId: string, userEmail: string, displayName?: string, createdAt?: string) => {
      const current = controller.getScope();
      if (current.kind === "account" && current.accountId !== userId) {
        await controller.teardownToGuest();
      }

      const nextScope = controller.enterAccount(userId, userEmail, displayName, createdAt);
      if (nextScope.kind !== "account") return;

      await runSyncCycle(controller, userId, nextScope.generation);
      if (!controller.isCurrent(userId, nextScope.generation)) {
        return;
      }
      await refreshStatus(controller.getScope());
      setDataVersion((v) => v + 1);
    },
    [controller, refreshStatus],
  );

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
      await enterVerifiedSession(
        user.id,
        user.email ?? email.trim(),
        extractPrivateDisplayName(user.user_metadata),
        user.created_at,
      );
    },
    [enterVerifiedSession],
  );

  const signUpWithPassword = useCallback(
    async (email: string, password: string, username: string, displayName: string) => {
      const client = await getSupabaseClient();
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: { data: {
          aperm_username: username.trim(),
          display_name: displayName.trim(),
          aperm_search_listing_v1: true,
          aperm_mutual_analytics_v1: true,
        } },
      });
      if (error) throw error;
      // Never enter signed-in scope or run import before email confirmation.
      if (data.session) {
        await client.auth.signOut({ scope: "local" }).catch(() => {});
      }
    },
    [],
  );

  const verifySignUpOtp = useCallback(
    async (email: string, token: string) => {
      const client = await getSupabaseClient();
      const { data, error } = await client.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: "signup",
      });
      if (error) throw error;
      const user = data.user;
      if (!user?.id || !data.session) {
        throw new Error("Confirmation succeeded without an active session.");
      }
      await enterVerifiedSession(
        user.id,
        user.email ?? email.trim(),
        extractPrivateDisplayName(user.user_metadata),
        user.created_at,
      );
    },
    [enterVerifiedSession],
  );

  const resendSignUpOtp = useCallback(async (email: string) => {
    const client = await getSupabaseClient();
    const { error } = await client.auth.resend({
      type: "signup",
      email: email.trim(),
    });
    if (error) throw error;
  }, []);

  const signInWithPassword = useCallback(
    async (identifier: string, password: string, expectedAccountId?: string) => {
      const client = expectedAccountId
        ? await createEphemeralSupabaseClient()
        : await getSupabaseClient();
      const login = normalizeLoginIdentifier(identifier);
      const { data, error } = login.includes("@")
        ? await client.auth.signInWithPassword({ email: login, password })
        : await (async () => {
            const result = await client.functions.invoke<{ access_token: string; refresh_token: string }>(
              "username-password", { body: { username: login, password } },
            );
            if (result.error) {
              if (result.error.context?.status === 400) throw new Error("Invalid login credentials.");
              if (result.error.context?.status === 429) throw new Error("Too many attempts. Try again later.");
              throw new Error("Username sign-in is unavailable. Try your email instead.");
            }
            if (!result.data?.access_token || !result.data?.refresh_token) {
              throw new Error("Username sign-in did not return a session. Try your email instead.");
            }
            return client.auth.setSession({ access_token: result.data.access_token, refresh_token: result.data.refresh_token });
          })();
      if (error) throw error;
      const user = data.user;
      if (!user?.id || !data.session) {
        throw new Error("Sign-in succeeded without an active session.");
      }
      if (expectedAccountId) {
        const saved = controller.getScope();
        if (user.id !== expectedAccountId ||
            saved.kind !== "account" || saved.accountId !== expectedAccountId) {
          await client.auth.signOut({ scope: "local" }).catch(() => {});
          throw new Error("Sign in with the original account to keep this device profile.");
        }
        const currentClient = await getSupabaseClient();
        const { error: restoreError } = await currentClient.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (restoreError) throw restoreError;
      }
      await enterVerifiedSession(
        user.id,
        user.email ?? "",
        extractPrivateDisplayName(user.user_metadata),
        user.created_at,
      );
    },
    [controller, enterVerifiedSession],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    const recoveryClient = await createEphemeralSupabaseClient();
    const { error } = await recoveryClient.auth.resetPasswordForEmail(
      email.trim(),
    );
    if (error && !/user not found|not allowed/i.test(error.message)) {
      throw error;
    }
  }, []);

  const verifyRecoveryAndSetPassword = useCallback(
    async (email: string, token: string, newPassword: string) => {
      const recoveryClient = await createEphemeralSupabaseClient();
      const { data, error } = await recoveryClient.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: "recovery",
      });
      if (error) throw error;
      if (!data.session) {
        throw new Error("Recovery code could not be verified.");
      }
      try {
        // Isolated non-persisting client: never touches main browser session or app scope.
        const { error: updateErr } = await recoveryClient.auth.updateUser({
          password: newPassword,
        });
        if (updateErr) throw updateErr;
      } finally {
        await recoveryClient.auth.signOut({ scope: "local" }).catch(() => {});
      }
    },
    [],
  );

  const signInWithOAuth = useCallback(
    async (provider: OAuthProviderId) => {
      if (!oauthProviders[provider]) {
        throw new Error("Not configured in this preview.");
      }
      const client = await getSupabaseClient();
      const redirectTo = buildOAuthRedirectUrl(window.location);
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          ...(provider === "google"
            ? { queryParams: { prompt: "select_account" } }
            : {}),
        },
      });
      if (error) throw error;
    },
    [oauthProviders],
  );

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<string> => {
      const current = controller.getScope();
      if (current.kind !== "account") {
        throw new Error("Sign in to save an account display name.");
      }
      if (!isAccountSyncConfigured()) {
        throw new Error("Account sync is not configured.");
      }
      const { accountId, generation } = current;
      const normalized = displayName.trim().slice(0, 60);
      const client = await getSupabaseClient();
      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();
      if (
        sessionError ||
        !controller.isCurrent(accountId, generation) ||
        sessionData.session?.user?.id !== accountId
      ) {
        throw new Error("Account session changed before saving.");
      }
      const { data, error } = await client.auth.updateUser({
        data: { display_name: normalized },
      });
      if (error) throw error;
      if (
        !controller.isCurrent(accountId, generation) ||
        data.user?.id !== accountId
      ) {
        throw new Error("Account session changed before saving.");
      }
      const saved = extractPrivateDisplayName(data.user.user_metadata);
      controller.updateDisplayName(accountId, generation, saved);
      return saved;
    },
    [controller],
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
    ): Promise<SignOutResult> => {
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
        const current = controller.getScope();
        if (current.kind === "account") {
          const db = new AccountDatabase(current.accountId);
          const remaining = await db.listOutbox();
          if (remaining.length > 0) {
            await refreshStatus(current);
            return {
              ok: false,
              error:
                "Pending or conflicted changes remain. Resolve conflicts, export pending work, or discard changes to sign out.",
            };
          }
        }
      }

      if (mode === "if_clean") {
        const current = controller.getScope();
        if (current.kind === "account") {
          const db = new AccountDatabase(current.accountId);
          if ((await db.listOutbox()).length > 0) {
            await refreshStatus(current);
            return { ok: false, hasUnsyncedChanges: true };
          }
        }
      }
      const activeBeforeTeardown = controller.getScope();
      if (activeBeforeTeardown.kind === "account") {
        clearCachedProfileScope(`account:${activeBeforeTeardown.accountId}`);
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
    [controller, refreshStatus, syncNow],
  );

  const sendDeleteOtp = useCallback(async () => {
    const current = controller.getScope();
    if (current.kind !== "account") {
      throw new Error("Sign in before deleting your account.");
    }
    const client = await getSupabaseClient();
    const { error } = await client.auth.signInWithOtp({
      email: current.email,
      options: { shouldCreateUser: false },
    });
    if (error) throw error;
  }, [controller]);

  const deleteCloudAccount = useCallback(
    async (
      otpCode: string,
      lockState?: ActivityLockState,
    ): Promise<{ ok: boolean; error?: string }> => {
      const current = controller.getScope();
      if (current.kind !== "account") {
        return { ok: false, error: "Not signed in." };
      }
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
      const trimmedOtp = otpCode.trim();
      if (!/^\d{6}$/.test(trimmedOtp)) {
        return {
          ok: false,
          error: "Enter the fresh 6-digit verification code sent to your email.",
        };
      }

      try {
        const client = await getSupabaseClient();
        const { data: verifyData, error: verifyError } =
          await client.auth.verifyOtp({
            email: current.email,
            token: trimmedOtp,
            type: "email",
          });
        if (verifyError || !verifyData.user?.id) {
          return {
            ok: false,
            error:
              verifyError?.message ??
              "Verification code is invalid or expired. Request a new code.",
          };
        }
        if (verifyData.user.id !== current.accountId) {
          return {
            ok: false,
            error: "Verified session does not match the active account.",
          };
        }

        const { data: fnData, error: fnError } = await client.functions.invoke(
          "delete-account",
          { method: "POST" },
        );
        if (fnError) {
          return {
            ok: false,
            error:
              fnError.message || "Could not delete cloud account. Please retry.",
          };
        }
        if (
          fnData &&
          typeof fnData === "object" &&
          "ok" in fnData &&
          !(fnData as { ok?: boolean }).ok
        ) {
          return {
            ok: false,
            error:
              (fnData as { error?: string }).error ??
              "Could not delete cloud account.",
          };
        }

        clearCachedProfileScope(`account:${current.accountId}`);
        await controller.teardownToGuest({
          remoteSignOut: async () => {
            await client.auth.signOut({ scope: "local" }).catch(() => {});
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
      const { accountId, generation } = current;
      const manifest = await executeGuestImport(accountId, categories);
      if (!controller.isCurrent(accountId, generation)) {
        return manifest;
      }
      setDataVersion((v) => v + 1);
      await refreshStatus(current);
      if (controller.isCurrent(accountId, generation)) {
        void syncNow();
      }
      return manifest;
    },
    [controller, refreshStatus, syncNow],
  );

  const resolveConflict = useCallback(
    async (opId: string, action: "accept_server" | "reapply_local") => {
      const current = controller.getScope();
      if (current.kind !== "account") return;
      const { accountId, generation } = current;
      const db = new AccountDatabase(accountId);
      await db.resolveOutboxConflict(opId, action);
      if (!controller.isCurrent(accountId, generation)) return;
      setDataVersion((v) => v + 1);
      await refreshStatus(current);
      if (action === "reapply_local" && controller.isCurrent(accountId, generation)) {
        void syncNow();
      }
    },
    [controller, refreshStatus, syncNow],
  );

  const value = useMemo<AccountContextValue>(
    () => ({
      bootReady,
      configured: isAccountSyncConfigured(),
      oauthProviders,
      oauthNotice,
      oauthError,
      clearOAuthFeedback,
      scope,
      syncStatus,
      outboxOps,
      dataVersion,
      syncNow,
      notifyLocalWrite,
      sendOtp,
      verifyOtp,
      signUpWithPassword,
      verifySignUpOtp,
      resendSignUpOtp,
      signInWithPassword,
      sendPasswordReset,
      verifyRecoveryAndSetPassword,
      signInWithOAuth,
      updateDisplayName,
      signOut,
      exportAccountBackup,
      sendDeleteOtp,
      deleteCloudAccount,
      previewImport,
      runImport,
      resolveConflict,
    }),
    [
      bootReady,
      oauthProviders,
      oauthNotice,
      oauthError,
      clearOAuthFeedback,
      scope,
      syncStatus,
      outboxOps,
      dataVersion,
      syncNow,
      notifyLocalWrite,
      sendOtp,
      verifyOtp,
      signUpWithPassword,
      verifySignUpOtp,
      resendSignUpOtp,
      signInWithPassword,
      sendPasswordReset,
      verifyRecoveryAndSetPassword,
      signInWithOAuth,
      updateDisplayName,
      signOut,
      exportAccountBackup,
      sendDeleteOtp,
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
