import { describe, expect, it, vi } from "vitest";
import { runSmoke, smokeConfig } from "../scripts/post-deploy-smoke.mjs";

const fakeEnv = {
  FRONTEND_URL: "https://app.aperm.test",
  API_URL: "https://worker.aperm.test",
  SUPABASE_URL: "https://accounts.aperm.test",
};
const now = Date.parse("2026-12-16T12:00:00Z");
const dayMs = 86_400_000;
const frontendHeaders = {
  "content-type": "text/html; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy": "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; connect-src 'self' https://worker.aperm.test wss://worker.aperm.test https://accounts.aperm.test wss://accounts.aperm.test",
};

function fixtures(overrides: Record<string, () => Response> = {}) {
  const make = (payload: string, type: string) => new Response(payload, { headers: { "content-type": type } });
  const known: Record<string, () => Response> = {
    "http://app.aperm.test/": () => Response.redirect("https://app.aperm.test/", 308),
    "http://worker.aperm.test/api/health": () => Response.redirect("https://worker.aperm.test/api/health", 301),
    "https://app.aperm.test/": () => new Response('<title>A Perm · Timer</title><div id="root"></div>', { headers: frontendHeaders }),
    "https://worker.aperm.test/api/health": () => Response.json({ ok: true, service: "aperm-multiplayer", version: "0.4.0" }, {
      headers: { "access-control-allow-origin": fakeEnv.FRONTEND_URL, vary: "Accept-Encoding, Origin" },
    }),
    "https://app.aperm.test/manifest.webmanifest": () => make(JSON.stringify({
      name: "A Perm", display: "standalone", icons: [{ sizes: "192x192" }, { sizes: "512x512" }],
    }), "application/manifest+json"),
    "https://app.aperm.test/sw.js": () => make("/* test fixture */", "text/javascript"),
    "https://app.aperm.test/THIRD_PARTY_NOTICES.txt": () => make("A Perm notices", "text/plain"),
    "https://app.aperm.test/algorithms/f2l-v1.json": () => Response.json({ cases: [] }),
    "https://app.aperm.test/algorithms/LICENSE-Logiqx.txt": () => make("GNU GENERAL PUBLIC LICENSE", "text/plain"),
    "https://app.aperm.test/aperm-missing-page-check": () => new Response("<h1>Page not found</h1>", { status: 404, headers: { "content-type": "text/html" } }),
    ...overrides,
  };
  return {
    fetchImpl: vi.fn(async (url: string | URL, init?: RequestInit) => {
      expect(init?.method).toBe("GET");
      expect(init?.redirect).toBe("manual");
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(new Headers(init?.headers).has("authorization")).toBe(false);
      const create = known[String(url)];
      if (!create) throw new Error("Fixture did not authorize this destination.");
      return create();
    }),
    certificateExpiry: vi.fn(async (origin: string) => {
      expect([fakeEnv.FRONTEND_URL, fakeEnv.API_URL]).toContain(origin);
      return now + dayMs * 35;
    }),
    log: vi.fn(),
    now: () => now,
  };
}

describe("hosted sign-off smoke, using only fixture responses", () => {
  it("requires three distinct canonical HTTPS addresses and trusted TLS", () => {
    expect(() => smokeConfig({})).toThrow(/three distinct/);
    for (const FRONTEND_URL of [
      "http://app.aperm.test", "https://app.aperm.test/", "https://app.aperm.test:444",
      "https://app.aperm.test/guess?next=anything", "https://127.0.0.1", fakeEnv.API_URL,
    ]) {
      expect(() => smokeConfig({ ...fakeEnv, FRONTEND_URL })).toThrow(/three distinct/);
    }
    expect(() => smokeConfig({ ...fakeEnv, NODE_TLS_REJECT_UNAUTHORIZED: "0" })).toThrow(/validation must be enabled/);
  });

  it("uses fixed GETs, validates CORS/CSP, checks the branded 404, and never requests a user record", async () => {
    const deps = fixtures();
    await runSmoke(smokeConfig(fakeEnv), deps);
    expect(deps.certificateExpiry.mock.calls.flat()).toEqual([fakeEnv.FRONTEND_URL, fakeEnv.API_URL]);
    const calls = deps.fetchImpl.mock.calls;
    expect(calls).toHaveLength(10);
    expect(new Headers(calls.find(([url]) => url === fakeEnv.API_URL + "/api/health")?.[1]?.headers).get("origin")).toBe(fakeEnv.FRONTEND_URL);
    expect(deps.log).toHaveBeenLastCalledWith(expect.stringContaining("Sign off browser, email, Social and Battle flows separately."));
  });

  it("health-only mode reads only frontend and Worker health; it fails when the Worker is not serving health", async () => {
    const deps = fixtures();
    await runSmoke(smokeConfig(fakeEnv), { ...deps, healthOnly: true });
    expect(deps.certificateExpiry).not.toHaveBeenCalled();
    expect(deps.fetchImpl.mock.calls.map(([url]) => url)).toEqual([fakeEnv.FRONTEND_URL + "/", fakeEnv.API_URL + "/api/health"]);
    const down = fixtures({ [fakeEnv.API_URL + "/api/health"]: () => new Response(null, { status: 503 }) });
    await expect(runSmoke(smokeConfig(fakeEnv), { ...down, healthOnly: true })).rejects.toThrow(/Worker health: expected HTTP 200, got 503/);
  });

  it("never follows a wrong redirect and clearly identifies expired or untrusted certificates", async () => {
    const wrong = fixtures({ "http://app.aperm.test/": () => Response.redirect("https://worker.aperm.test/", 308) });
    await expect(runSmoke(smokeConfig(fakeEnv), wrong)).rejects.toThrow(/same host and path/);
    expect(wrong.fetchImpl.mock.calls.map(([url]) => url)).toEqual(["http://app.aperm.test/"]);
    const expiring = fixtures();
    expiring.certificateExpiry.mockResolvedValue(now + dayMs);
    await expect(runSmoke(smokeConfig(fakeEnv), expiring)).rejects.toThrow(/certificate expires/);
    expect(expiring.fetchImpl).not.toHaveBeenCalled();
    const untrusted = fixtures();
    untrusted.certificateExpiry.mockRejectedValue(new Error("synthetic TLS failure"));
    await expect(runSmoke(smokeConfig(fakeEnv), untrusted)).rejects.toThrow(/trusted TLS connection/);
  });

  it("fails clearly when browser origin wiring or missing-route behavior is wrong", async () => {
    const missingCspOrigin = fixtures({ [fakeEnv.FRONTEND_URL + "/"]: () =>
      new Response('<title>A Perm</title><div id="root"></div>', { headers: {
        ...frontendHeaders, "content-security-policy": frontendHeaders["content-security-policy"].replace(" wss://accounts.aperm.test", ""),
      } }),
    });
    await expect(runSmoke(smokeConfig(fakeEnv), missingCspOrigin)).rejects.toThrow(/connect-src differs/);
    const wrongCors = fixtures({ [fakeEnv.API_URL + "/api/health"]: () => Response.json({ ok: true, service: "aperm-multiplayer", version: "0.4.0" }) });
    await expect(runSmoke(smokeConfig(fakeEnv), wrongCors)).rejects.toThrow(/approved browser origin not reflected/);
    const soft404 = fixtures({ [fakeEnv.FRONTEND_URL + "/aperm-missing-page-check"]: () => new Response("<h1>Page not found</h1>") });
    await expect(runSmoke(smokeConfig(fakeEnv), soft404)).rejects.toThrow(/Missing document: expected HTTP 404, got 200/);
  });
});
