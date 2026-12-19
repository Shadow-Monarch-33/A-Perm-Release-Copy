import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

function guardLegacyLessonModules(): Plugin {
  // Artwork and datasets used by Train are intentionally absent from this list.
  const legacyLessons = new Set([
    "algorithms/Algorithms.tsx",
    ...["CaseDetail", "CollectionBrowser", "InteractiveMethodWorkspace", "MethodExplorer", "TwoLookCollection"]
      .map((name) => "algorithms/components/" + name + ".tsx"),
    ...["beginnerLbl", "families", "methods", "workshopSources", "zz"]
      .map((name) => "algorithms/data/" + name + ".ts"),
    "imports/ImportedCollection.tsx",
    ...["methodStages", "methodWorkshops", "advancedMethodWorkshops", "familyMethodWorkshops", "quickCaseSets", "learnParents"]
      .map(name => "v3/learn/" + name + ".ts"),
    ...["LearnHome", "AlgPlayground", "AlgorithmBasicsView", "MethodOverview"]
      .map(name => "v3/learn/" + name + ".tsx"),
  ]);
  return {
    name: "aperm-legacy-lesson-bundle",
    apply: "build",
    generateBundle(_options, output) {
      for (const entry of Object.values(output)) {
        if (entry.type !== "chunk") continue;
        for (const moduleId of Object.keys(entry.modules)) {
          const normalized = moduleId.split("?")[0].replaceAll("\\", "/");
          const marker = normalized.lastIndexOf("/src/");
          if (marker < 0) continue;
          const source = normalized.slice(marker + "/src/".length);
          if (legacyLessons.has(source)) {
            this.error("Legacy lesson module in release bundle: " + source);
          }
          if (source.startsWith("v3/learn/") && entry.name !== "LearnView") {
            this.error("Lesson outside the lazy LearnView chunk: " + source);
          }
        }
      }
    },
  };
}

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
    guardLegacyLessonModules(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src/pwa",
      filename: "sw.ts",
      injectRegister: false,
      manifest: false,
      injectManifest: {
        globPatterns: ["**/*.{html,js,css,svg,png,woff2,webmanifest}"],
        globIgnores: [
          "**/LearnView-*.{js,css}",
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
    sourcemap: false,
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
