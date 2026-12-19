import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const policy = readFileSync("public/_headers", "utf8")
  .split("Content-Security-Policy: ")[1]
  .trim();

test.beforeEach(async ({ page }) => {
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "document") {
      try {
        const response = await route.fetch();
        await route.fulfill({
          response,
          headers: { ...response.headers(), "content-security-policy": policy },
        });
      } catch {
        await route.continue();
      }
    } else {
      await route.continue();
    }
  });
});

test("PWA manifest, raster PNG icons, service worker activation, and offline reload work under strict CSP", async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  // 1. Verify manifest.webmanifest and all declared icons return HTTP 200
  const manifestRes = await request.get("/manifest.webmanifest");
  expect(manifestRes.status()).toBe(200);
  const manifest = (await manifestRes.json()) as {
    name: string;
    display: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };
  expect(manifest.name).toBe("A Perm");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.some((i) => i.sizes === "192x192" && i.type === "image/png")).toBe(true);
  expect(manifest.icons.some((i) => i.sizes === "512x512" && i.type === "image/png")).toBe(true);
  expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);

  for (const icon of manifest.icons) {
    const iconRes = await request.get(`/${icon.src.replace(/^\.?\//, "")}`);
    expect(iconRes.status(), `Icon ${icon.src} failed`).toBe(200);
  }
  const appleIcon = await request.get("/icons/apple-touch-icon-180.png");
  expect(appleIcon.status()).toBe(200);

  // 2. Load Timer V3 under CSP and verify Service Worker activates cleanly
  await page.goto("/");
  await expect(page.locator(".timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 30000 },
  );
  await expect(page.getByTestId("v3-scramble-text")).not.toContainText("Generating", { timeout: 20000 });

  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          if (!("serviceWorker" in navigator)) return "unsupported";
          const reg = await navigator.serviceWorker.ready;
          return reg.active?.state ?? "none";
        }),
      { timeout: 15000 },
    )
    .toBe("activated");

  // Reload once so the activated SW controls the document cleanly
  await page.reload();
  await expect(page.locator(".timer-area")).toHaveAttribute(
    "aria-disabled",
    "false",
    { timeout: 20000 },
  );
  const controlled = await page.evaluate(
    () => Boolean(navigator.serviceWorker.controller),
  );
  expect(controlled).toBe(true);

  // Learn is loaded only when visited, and then the worker can cache it.
  await page.getByRole("button", { name: "Learn methods and cases" }).click();
  await expect(page.getByRole("link", { name: "Cube Notation" })).toBeVisible();
  await page.getByRole("button", { name: "Solve timer" }).click();

  // 3. Go offline and reload: Timer V3 + 3x3 scramble + always-visible preview still boot cleanly
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".timer-area")).toHaveAttribute(
      "aria-disabled",
      "false",
      { timeout: 20000 },
    );
    await expect(page.getByTestId("v3-scramble-text")).not.toContainText("Generating", { timeout: 20000 });
    await page.goto("/#/v2/algorithms/cfop/pll");
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#root")).toHaveText("Lmao nice try");
    const lesson = await page.goto("/learn/notation", { waitUntil: "domcontentloaded" });
    expect(lesson?.fromServiceWorker()).toBe(true);
    await expect(page.getByTestId("v3-learn-notation")).toBeVisible();
  } finally {
    await context.setOffline(false);
  }

  // Vite's preview serves its own SPA fallback. On the deployed host an
  // unknown HTTP path must reach the host so it can return the static 404.
  const missing = await page.goto("/missing-preview-page");
  expect(missing?.fromServiceWorker()).toBe(false);
  expect(errors).toEqual([]);
});

test("a cache-first worker is replaced mid-solve and the next launch gets live HTML", async ({
  page, context,
}) => {
  test.setTimeout(60_000);
  const { preview } = await import("vite");
  const shell = readFileSync("dist/index.html", "utf8");
  // Model the prompt worker's cached navigation without needing a second checkout.
  // The real production entry runs in both documents.
  let legacy = true;
  let live = shell;
  const server = await preview({
    configFile: false,
    envDir: false,
    preview: { host: "127.0.0.1", port: 0, headers: { "Content-Security-Policy": policy } },
    plugins: [{
      name: "release-fixture",
      configurePreviewServer({ middlewares }) {
        middlewares.use((req, res, next) => {
          if (legacy && req.url === "/sw.js") {
            res.setHeader("Content-Type", "application/javascript");
            res.end(`self.addEventListener("fetch", event => {
              if (event.request.mode === "navigate") event.respondWith(new Response(
                ${JSON.stringify(shell.replace("<html ", '<html data-release="old" '))},
                { headers: { "Content-Type": "text/html; charset=utf-8" } }
              ));
            });`);
          } else if (req.url === "/" || req.url === "/index.html") {
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(live);
          } else next();
        });
      },
    }],
  });
  try {
    const address = server.httpServer.address();
    if (!address || typeof address === "string") throw new Error("Missing preview port");
    const origin = "http://127.0.0.1:" + address.port;
    await page.goto(origin);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-release", "old");
    const timer = page.locator(".timer-area");
    await expect(timer).toHaveAttribute("data-timer-ready", "true", { timeout: 15_000 });
    await timer.focus();
    await page.keyboard.down("Space");
    await expect(timer).toHaveAttribute("data-phase", "ready");
    await page.keyboard.up("Space");
    await expect(timer).toHaveAttribute("data-phase", "running");

    legacy = false;
    await page.evaluate(async () => {
      const sw = navigator.serviceWorker;
      const changed = new Promise(resolve => sw.addEventListener("controllerchange", resolve, { once: true }));
      await (await sw.ready).update();
      await changed;
    });
    // Change HTML *after* installation so a precache hit cannot pass this check.
    live = shell.replace("<html ", '<html data-release="live" ');
    const fresh = await context.newPage();
    await fresh.goto(origin);
    await expect(fresh.locator("html")).toHaveAttribute("data-release", "live");
    await expect(page.locator("html")).toHaveAttribute("data-release", "old");
    await expect(timer).toHaveAttribute("data-phase", "running");
    await page.bringToFront();
    await timer.focus();
    await page.keyboard.press("Space");
    await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-release", "live");
    await expect(page.getByTestId("v3-open-history-btn")).toHaveAccessibleName("Solve History (1 solves)");
  } finally {
    await server.close();
  }
});
