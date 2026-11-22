import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: 6002,
    strictPort: true,
    allowedHosts: [".trycloudflare.com"],
  },
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      manifest: false,
      workbox: {
        globPatterns: ["**/*.{html,js,css,svg,png,woff2,webmanifest}"],
        globIgnores: [
          "**/Algorithms-*.js",
          "**/CubeViewer-*.js",
          "**/Practice-*.js",
          "**/Question-*.js",
          "**/Execution-*.js",
          "**/Analytics-*.js",
          "**/BattleModes-*.js",
          "**/Challenges-*.js",
          "**/GhostRace-*.js",
          "**/Community*.js",
          "**/DataTransfer-*.js",
          "**/ImportedCollection-*.js",
          "**/PrimitivesDemo-*.js",
          "**/cubing-chunks-twisty-dynamic-3d*.js",
          "**/cubing-twisty-index*.js",
          "**/cubing-chunks-puzzles-dynamic-side-events*.js",
          "**/cubing-chunks-puzzles-dynamic-unofficial*.js",
          "**/cubing-chunks-search-dynamic-sgs-*.js",
          "**/cubing-chunks-search-dynamic-solve-4x4x4*.js",
          "**/cubing-chunks-search-dynamic-solve-fto*.js",
          "**/cubing-chunks-search-dynamic-solve-kilominx*.js",
          "**/cubing-chunks-search-dynamic-solve-master-tetraminx*.js",
          "algorithms/**",
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && url.pathname.startsWith("/algorithms/"),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "aperm-algorithms-data",
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin &&
              url.pathname.startsWith("/assets/") &&
              /\.(?:js|css)$/.test(url.pathname),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "aperm-lazy-assets",
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
        navigateFallback: "index.html",
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  optimizeDeps: {
    entries: ["index.html"],
    exclude: ["cubing"],
  },
  build: {
    // cubing's URL-based workers share modules with its viewer;
    // keep them out of the DOM entry.
    modulePreload: false,
    rollupOptions: {
      output: {
        manualChunks(id, { getModuleInfo }) {
          const marker = "/node_modules/cubing/dist/lib/cubing/";
          if (id.includes(marker) && getModuleInfo(id)?.exports.length)
            return (
              "cubing-" + id.split(marker)[1].replace(/[^a-zA-Z0-9-]/g, "-")
            );
          if (id.includes("vite/preload-helper")) return "preload-helper";
        },
      },
    },
  },
  worker: { format: "es" },
});
