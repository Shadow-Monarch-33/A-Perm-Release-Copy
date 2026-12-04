import { closeAccountDb, deleteAccountDb } from "./accountDb";
import type { AccountScope, TransitionMarker } from "./types";

const ACTIVE_ACCOUNT_KEY = "aperm-active-account-v1";
const TRANSITION_MARKER_KEY = "aperm-account-transition-v1";
const DEVICE_PREFIX = "aperm-device-";
const CHANNEL_NAME = "aperm-account-scope-v1";

export interface ActivityLockState {
  timerActive: boolean;
  roomActive: boolean;
  uncommittedWrites: boolean;
}

export function isIdentityChangeBlocked(state: ActivityLockState): string | null {
  if (state.timerActive) {
    return "Finish or cancel the active timer before changing accounts.";
  }
  if (state.roomActive) {
    return "Leave the active race room before changing accounts.";
  }
  if (state.uncommittedWrites) {
    return "Wait for the current local save to finish before changing accounts.";
  }
  return null;
}

export function deviceStorageKey(
  scope: AccountScope,
  guestKey: string,
  suffix: string,
): string {
  if (scope.kind === "guest") return guestKey;
  return `${DEVICE_PREFIX}${scope.accountId}-${suffix}`;
}

export function readTransitionMarker(
  storage: Pick<Storage, "getItem"> = localStorage,
): TransitionMarker | null {
  try {
    const raw = storage.getItem(TRANSITION_MARKER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TransitionMarker;
    if (
      parsed &&
      typeof parsed === "object" &&
      (parsed.state === "signing_out" || parsed.state === "switching") &&
      typeof parsed.accountId === "string" &&
      parsed.accountId.length > 0
    ) {
      return parsed;
    }
  } catch {
    // ignore malformed marker
  }
  return null;
}

export function writeTransitionMarker(
  marker: TransitionMarker,
  storage: Pick<Storage, "setItem"> = localStorage,
): void {
  storage.setItem(TRANSITION_MARKER_KEY, JSON.stringify(marker));
}

export function clearTransitionMarker(
  storage: Pick<Storage, "removeItem"> = localStorage,
): void {
  storage.removeItem(TRANSITION_MARKER_KEY);
}

export function readPersistedAccountScope(
  storage: Pick<Storage, "getItem"> = localStorage,
): AccountScope {
  if (readTransitionMarker(storage)) {
    return { kind: "guest" };
  }
  try {
    const raw = storage.getItem(ACTIVE_ACCOUNT_KEY);
    if (!raw) return { kind: "guest" };
    const parsed = JSON.parse(raw) as {
      accountId?: unknown;
      email?: unknown;
      displayName?: unknown;
      createdAt?: unknown;
      generation?: unknown;
    };
    if (
      typeof parsed.accountId === "string" &&
      parsed.accountId.length > 0 &&
      typeof parsed.email === "string"
    ) {
      return {
        kind: "account",
        accountId: parsed.accountId,
        email: parsed.email,
        displayName:
          typeof parsed.displayName === "string" ? parsed.displayName : undefined,
        ...(typeof parsed.createdAt === "string" ? { createdAt: parsed.createdAt } : {}),
        generation:
          typeof parsed.generation === "number" &&
          Number.isFinite(parsed.generation)
            ? parsed.generation
            : 1,
      };
    }
  } catch {
    // ignore malformed persisted scope
  }
  return { kind: "guest" };
}

export function persistAccountScope(
  scope: AccountScope,
  storage: Pick<Storage, "setItem" | "removeItem"> = localStorage,
): void {
  if (scope.kind === "guest") {
    storage.removeItem(ACTIVE_ACCOUNT_KEY);
    return;
  }
  storage.setItem(
    ACTIVE_ACCOUNT_KEY,
    JSON.stringify({
      accountId: scope.accountId,
      email: scope.email,
      ...(typeof scope.displayName === "string"
        ? { displayName: scope.displayName }
        : {}),
      ...(scope.createdAt ? { createdAt: scope.createdAt } : {}),
      generation: scope.generation,
    }),
  );
}

export function purgeAccountLocalKeys(
  accountId: string,
  local: Storage = localStorage,
  session?: Storage,
): void {
  const prefix = `${DEVICE_PREFIX}${accountId}-`;
  const removeMatching = (store: Storage) => {
    const toRemove: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!k) continue;
      if (
        k.startsWith(prefix) ||
        k.startsWith("sb-") ||
        k.startsWith("aperm-auth-")
      ) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      store.removeItem(k);
    }
  };
  removeMatching(local);
  if (session) removeMatching(session);
  local.removeItem(ACTIVE_ACCOUNT_KEY);
}

export async function purgeAccountFromDevice(
  accountId: string,
  options?: {
    local?: Storage;
    session?: Storage;
    broadcast?: boolean;
  },
): Promise<void> {
  const local = options?.local ?? localStorage;
  const session =
    options?.session ??
    (typeof sessionStorage !== "undefined" ? sessionStorage : undefined);

  if (options?.broadcast !== false && typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "close-account-db", accountId });
      ch.close();
    } catch {
      // ignore BroadcastChannel errors
    }
  }

  closeAccountDb(accountId);
  await deleteAccountDb(accountId);
  purgeAccountLocalKeys(accountId, local, session);
}

export async function completePendingTransitionIfAny(
  local: Storage = localStorage,
  session?: Storage,
): Promise<TransitionMarker | null> {
  const marker = readTransitionMarker(local);
  if (!marker) return null;
  await purgeAccountFromDevice(marker.accountId, {
    local,
    session,
    broadcast: true,
  });
  clearTransitionMarker(local);
  return marker;
}

export class ScopeController {
  private scope: AccountScope;
  private generation: number;
  private listeners = new Set<(scope: AccountScope) => void>();
  private channel: BroadcastChannel | null = null;

  constructor(initial?: AccountScope) {
    this.scope = initial ?? readPersistedAccountScope();
    this.generation =
      this.scope.kind === "account" ? this.scope.generation : 0;
    this.connect();
  }

  connect(): void {
    if (this.channel || typeof BroadcastChannel === "undefined") return;
    try {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        const msg = event.data as
          | { type?: string; accountId?: string }
          | undefined;
        if (!msg) return;
        if (msg.type === "close-account-db" && msg.accountId) {
          closeAccountDb(msg.accountId);
        }
        if (
          msg.type === "invalidate-scope" &&
          this.scope.kind === "account" &&
          this.scope.accountId === msg.accountId
        ) {
          this.setGuestLocal();
        }
        if (
          msg.type === "invalidate-other-accounts" &&
          this.scope.kind === "account" &&
          msg.accountId &&
          this.scope.accountId !== msg.accountId
        ) {
          this.setGuestLocal();
        }
      };
    } catch {
      this.channel = null;
    }
  }

  getScope(): AccountScope {
    return this.scope;
  }

  getGeneration(): number {
    return this.generation;
  }

  isCurrent(accountId: string, generation: number): boolean {
    return (
      this.scope.kind === "account" &&
      this.scope.accountId === accountId &&
      this.scope.generation === generation
    );
  }

  subscribe(listener: (scope: AccountScope) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const l of this.listeners) l(this.scope);
  }

  private setGuestLocal() {
    this.generation += 1;
    this.scope = { kind: "guest" };
    persistAccountScope(this.scope);
    this.emit();
  }

  enterAccount(
    accountId: string,
    email: string,
    displayName?: string,
    createdAt?: string,
  ): AccountScope {
    this.generation += 1;
    this.scope = {
      kind: "account",
      accountId,
      email,
      ...(typeof displayName === "string" ? { displayName } : {}),
      ...(createdAt ? { createdAt } : {}),
      generation: this.generation,
    };
    persistAccountScope(this.scope);
    if (this.channel) {
      try {
        this.channel.postMessage({
          type: "invalidate-other-accounts",
          accountId,
        });
      } catch {
        // ignore
      }
    }
    this.emit();
    return this.scope;
  }

  updateDisplayName(
    accountId: string,
    generation: number,
    displayName: string,
    createdAt?: string,
  ): boolean {
    if (!this.isCurrent(accountId, generation) || this.scope.kind !== "account") {
      return false;
    }
    if ((this.scope.displayName ?? "") === displayName && (!createdAt || this.scope.createdAt === createdAt)) {
      return true;
    }
    this.scope = {
      ...this.scope,
      displayName,
      ...(createdAt ? { createdAt } : {}),
    };
    persistAccountScope(this.scope);
    this.emit();
    return true;
  }

  async teardownToGuest(options?: {
    remoteSignOut?: () => Promise<void>;
  }): Promise<void> {
    if (this.scope.kind !== "account") return;
    const prevAccountId = this.scope.accountId;
    const prevGen = this.scope.generation;

    writeTransitionMarker({
      state: "signing_out",
      accountId: prevAccountId,
      generation: prevGen,
      startedAt: Date.now(),
    });

    // Immediately invalidate local generation and switch UI to guest fence.
    this.setGuestLocal();

    if (this.channel) {
      try {
        this.channel.postMessage({
          type: "invalidate-scope",
          accountId: prevAccountId,
        });
      } catch {
        // ignore
      }
    }

    if (options?.remoteSignOut) {
      try {
        await options.remoteSignOut();
      } catch {
        // Offline sign-out still purges local credentials/state immediately.
      }
    }

    await purgeAccountFromDevice(prevAccountId);
    clearTransitionMarker();
  }

  destroy(): void {
    this.channel?.close();
    this.channel = null;
    this.listeners.clear();
  }
}
