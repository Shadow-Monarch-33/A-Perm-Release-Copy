import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountDatabase } from "../src/accounts/accountDb";
import {
  buildCleanPostOAuthUrl,
  buildOAuthRedirectUrl,
  parseOAuthCallbackParams,
} from "../src/accounts/oauthCallback";
import { ScopeController } from "../src/accounts/scopeManager";
import * as supabaseClientMod from "../src/accounts/supabaseClient";
import { runSyncCycle } from "../src/accounts/syncEngine";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe("Account hardening: cross-tab, bearer fencing, and OAuth PKCE helpers", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it("propagates invalidate-scope and invalidate-other-accounts across tabs via BroadcastChannel", () => {
    const channels = new Map<string, Set<{ onmessage: ((ev: MessageEvent) => void) | null }>>();
    class MockBroadcastChannel {
      name: string;
      onmessage: ((ev: MessageEvent) => void) | null = null;
      constructor(name: string) {
        this.name = name;
        if (!channels.has(name)) channels.set(name, new Set());
        channels.get(name)!.add(this);
      }
      postMessage(data: unknown) {
        for (const peer of channels.get(this.name) ?? []) {
          if (peer !== this && peer.onmessage) {
            peer.onmessage({ data } as MessageEvent);
          }
        }
      }
      close() {
        channels.get(this.name)?.delete(this);
      }
    }
    Object.defineProperty(globalThis, "BroadcastChannel", {
      value: MockBroadcastChannel,
      configurable: true,
    });

    const tab1 = new ScopeController({ kind: "guest" });
    const tab2 = new ScopeController({ kind: "guest" });

    tab1.enterAccount("acc-a", "a@local.test");
    tab2.enterAccount("acc-a", "a@local.test");
    expect(tab2.getScope().kind).toBe("account");

    // Tab 1 entering a different account invalidates Tab 2's older account scope.
    tab1.enterAccount("acc-b", "b@local.test");
    expect(tab2.getScope()).toEqual({ kind: "guest" });

    tab1.destroy();
    tab2.destroy();
  });

  it("rejects sync when bearer session UUID does not match cached account scope", async () => {
    vi.spyOn(supabaseClientMod, "isAccountSyncConfigured").mockReturnValue(true);
    const rpcSpy = vi.fn();
    vi.spyOn(supabaseClientMod, "getSupabaseClient").mockResolvedValue({
      auth: {
        getSession: async () => ({
          data: {
            session: {
              user: { id: "different-user-uuid" },
              expires_at: Math.floor(Date.now() / 1000) + 3600,
            },
          },
          error: null,
        }),
        refreshSession: async () => ({ data: { session: null }, error: null }),
      },
      rpc: rpcSpy,
    } as never);

    const controller = new ScopeController({ kind: "guest" });
    const scope = controller.enterAccount("expected-user-uuid", "a@local.test");
    expect(scope.kind).toBe("account");
    const gen = scope.kind === "account" ? scope.generation : 0;

    const res = await runSyncCycle(controller, "expected-user-uuid", gen);
    expect(res).toEqual({ ok: false, changed: false });
    expect(rpcSpy).not.toHaveBeenCalled();

    const db = new AccountDatabase("expected-user-uuid");
    const meta = await db.getMeta();
    expect(meta.lastSyncErrorKind).toBe("auth");
    expect(meta.lastSyncError).toContain("does not match");

    controller.destroy();
  });

  it("fences late sync responses when scope generation changes mid-flight", async () => {
    vi.spyOn(supabaseClientMod, "isAccountSyncConfigured").mockReturnValue(true);
    const controller = new ScopeController({ kind: "guest" });
    const scope = controller.enterAccount("acc-fence", "fence@local.test");
    const gen = scope.kind === "account" ? scope.generation : 0;

    vi.spyOn(supabaseClientMod, "getSupabaseClient").mockResolvedValue({
      auth: {
        getSession: async () => {
          // Simulate sign-out / scope change happening while getSession is in flight.
          await controller.teardownToGuest();
          return {
            data: {
              session: {
                user: { id: "acc-fence" },
                expires_at: Math.floor(Date.now() / 1000) + 3600,
              },
            },
            error: null,
          };
        },
      },
      rpc: vi.fn(),
    } as never);

    const res = await runSyncCycle(controller, "acc-fence", gen);
    expect(res).toEqual({ ok: false, changed: false });
    expect(controller.getScope()).toEqual({ kind: "guest" });

    controller.destroy();
  });

  it("builds fixed same-origin PKCE redirect URLs and strips callback params cleanly", () => {
    const redirect = buildOAuthRedirectUrl({
      origin: "http://127.0.0.1:4173",
      pathname: "/",
    });
    expect(redirect).toBe("http://127.0.0.1:4173/?aperm_auth_callback=1");

    const parsedCode = parseOAuthCallbackParams(
      "?aperm_auth_callback=1&code=pkce-code-123&state=xyz",
    );
    expect(parsedCode).toEqual({
      isCallback: true,
      code: "pkce-code-123",
      error: null,
      errorDescription: null,
    });

    const parsedErr = parseOAuthCallbackParams(
      "?aperm_auth_callback=1&error=access_denied&error_description=User+cancelled",
    );
    expect(parsedErr).toEqual({
      isCallback: true,
      code: null,
      error: "access_denied",
      errorDescription: "User cancelled",
    });

    // Unrelated query params without callback flag are ignored.
    expect(parseOAuthCallbackParams("?code=random").isCallback).toBe(false);

    const clean = buildCleanPostOAuthUrl({
      pathname: "/",
      search: "?aperm_auth_callback=1&code=pkce-code-123&state=xyz&keep=1",
      hash: "",
    });
    expect(clean).toBe("/?keep=1#/me");
  });
});
