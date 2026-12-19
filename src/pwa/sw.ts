import { ExpirationPlugin } from "workbox-expiration";
import { matchPrecache, precacheAndRoute, type PrecacheEntry } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { StaleWhileRevalidate } from "workbox-strategies";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: PrecacheEntry[]; skipWaiting(): Promise<void> };

const algorithmData = /^\/algorithms\/[^/]+\.(?:json|txt)$/i;

// First match wins. Precache routing would otherwise resolve both / and
// /index.html to the installed shell before we could check for a release.
registerRoute(
  ({ request, sameOrigin, url: { pathname } }) =>
    sameOrigin && request.mode === "navigate" &&
    (pathname === "/" || pathname === "/index.html" ||
      (/^\/(?:v2\/)?(?:learn|algorithms)(?:\/|$)/i.test(pathname) && !algorithmData.test(pathname))),
  async ({ request }) => {
    // Preserve the original URL (including OAuth parameters) without caching it.
    try {
      const response = await fetch(request, { cache: "no-store" });
      if (response.status < 500) return response;
      return (await matchPrecache("/index.html")) ?? response;
    } catch (error) {
      const shell = await matchPrecache("/index.html");
      if (shell) return shell;
      throw error;
    }
  },
);

// Replace even a prompt-mode worker with tabs open. Existing documents keep
// running their own code until navigation. Deployments retain their hashed assets.
void self.skipWaiting();
precacheAndRoute(self.__WB_MANIFEST, { directoryIndex: "" });

function staleWhileRevalidate(cacheName: string, maxEntries: number) {
  return new StaleWhileRevalidate({
    cacheName,
    plugins: [new ExpirationPlugin({ maxEntries, maxAgeSeconds: 60 * 60 * 24 * 30 })],
  });
}

registerRoute(
  ({ url, sameOrigin, request }) =>
    sameOrigin && url.pathname.startsWith("/algorithms/") &&
    (request.mode !== "navigate" || algorithmData.test(url.pathname)),
  staleWhileRevalidate("aperm-algorithms-data", 40),
);
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && /^\/assets\/.*\.(?:js|css)$/.test(url.pathname),
  staleWhileRevalidate("aperm-lazy-assets", 80),
);
