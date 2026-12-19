import { afterAll, beforeAll, expect, it, vi } from "vitest";

const origin = "https://aperm.test";
const skipWaiting = vi.fn().mockResolvedValue(undefined);
const network = vi.fn();
const match = vi.fn();
const listeners: Array<(event: Partial<FetchEvent>) => void> = [];

beforeAll(async () => {
  // Use Workbox's real first-match router, including precache URL matching.
  vi.stubGlobal("location", new URL("/sw.js", origin));
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("self", {
    location,
    skipWaiting,
    __WB_MANIFEST: [{ url: "index.html", revision: "A" }],
    caches: { open: async () => ({ match }) },
    addEventListener(type: string, listener: typeof listeners[number]) {
      if (type === "fetch") listeners.push(listener);
    },
  });
  await import("../src/pwa/sw");
});

afterAll(() => vi.unstubAllGlobals());

function dispatch(path: string, mode: RequestMode = "navigate") {
  const request = new Request(new URL(path, origin));
  Object.defineProperty(request, "mode", { value: mode });
  let result: Promise<Response> | undefined;
  for (const listener of listeners) {
    listener({ request, respondWith(response) { result = Promise.resolve(response); } });
  }
  return result;
}

it("requests activation without a message from a prompt-mode client", () => {
  expect(skipWaiting).toHaveBeenCalledOnce();
});

it.each(["/", "/index.html", "/?utm_source=test", "/?aperm_auth_callback=1&code=synthetic",
  "/learn/notation", "/algorithms/cfop/pll", "/v2/learn", "/v2/algorithms/roux/cmll"])(
  "requests the current release at %s and uses the installed shell offline",
  async (path) => {
    network.mockResolvedValueOnce(new Response("B"));
    expect(await (await dispatch(path))?.text()).toBe("B");
    expect(network).toHaveBeenLastCalledWith(expect.objectContaining({ url: origin + path }), { cache: "no-store" });

    network.mockRejectedValueOnce(new TypeError("offline"));
    match.mockResolvedValueOnce(new Response("A"));
    expect(await (await dispatch(path))?.text()).toBe("A");
    expect(match).toHaveBeenLastCalledWith(origin + "/index.html?__WB_REVISION__=A");
  },
);

it("leaves unrelated paths and other origins to the host", () => {
  for (const path of ["/api/account", "/missing", "/learn-more", "https://other.test/"]) {
    expect(dispatch(path)).toBeUndefined();
  }
});

it("does not serve shell HTML to data, assets or ordinary fetches", async () => {
  expect(dispatch("/", "cors")).toBeUndefined();
  expect(dispatch("/learn/notation", "cors")).toBeUndefined();
  const { StaleWhileRevalidate } = await import("workbox-strategies");
  const handle = vi.spyOn(StaleWhileRevalidate.prototype, "handle")
    .mockImplementation(async () => new Response("runtime"));
  try {
    for (const path of ["/algorithms/f2l-v1.json?x=1", "/algorithms/LICENSE-Logiqx.txt", "/assets/lazy.js"]) {
      expect(await (await dispatch(path))?.text()).toBe("runtime");
    }
  } finally {
    handle.mockRestore();
  }
});

it("keeps host 404s and falls back on server outages", async () => {
  network.mockResolvedValueOnce(new Response(null, { status: 404 }));
  expect((await dispatch("/"))?.status).toBe(404);
  network.mockResolvedValueOnce(new Response(null, { status: 503 }));
  match.mockResolvedValueOnce(new Response("A"));
  expect(await (await dispatch("/"))?.text()).toBe("A");
});

it("registers once on web without subscribing tabs to controller changes", async () => {
  const register = vi.fn().mockResolvedValue({});
  const addEventListener = vi.fn();
  vi.stubEnv("PROD", true);
  vi.stubGlobal("navigator", { serviceWorker: { register, addEventListener } });
  try {
    const { initPwaRegistration } = await import("../src/pwa/register");
    vi.stubGlobal("window", { __TAURI__: {} });
    initPwaRegistration();
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true } });
    initPwaRegistration();
    expect(register).not.toHaveBeenCalled();

    vi.stubGlobal("window", {});
    initPwaRegistration();
    initPwaRegistration();
    expect(register).toHaveBeenCalledExactlyOnceWith("/sw.js");
    expect(addEventListener).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
