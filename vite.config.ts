
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: 6002,
    strictPort: true,
    allowedHosts: [".trycloudflare.com"],
  },
  plugins: [react(), tailwind()],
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
