# PRODUCT.md — A Perm 2.0

A Perm is a speedcubing training and competition workbench built as a fast, offline-capable Progressive Web App (with optional desktop and mobile wrappers), keeping timing accuracy, cubing mathematics, and user solve ownership front and center.

## Core Capabilities

1. **Timer (`#/timer`)**
   - Hold-to-ready (`Space` / `Enter` / touch surface) and WCA-style 15s inspection timing with `8s` / `12s` visual and audio warnings, plus `+2` and `DNF` penalties.
   - Multi-event WCA & popular puzzle scrambles powered by `cubing.js` workers, scramble previews (2D SVG / 54-sticker net for 3×3×3), optional official scramble import/provenance tools, per-event session management, and an integrated solve history.

2. **Algorithms (`#/algorithms`)**
   - Unified library organized around `Method → Stage → Collection → Case` across full OLL/PLL, Two-Look courses, solving method guides (CFOP, Roux, ZZ, Beginner), and curated collections (F2L, CMLL, COLL) with alternative algorithms, favorites, and lazy 3D playback (`twisty-player`).

3. **Practice (`#/practice`)**
   - Three distinct training modes sharing a unified Practice frame:
     - **Recognition:** Objective case-identification drills from scrambled state previews.
     - **Algorithm Recall:** Self-assessed recall drills with reveal/pass/miss logging.
     - **Execution:** Variant-isolated physical execution timing, setups, penalty edits, and statistics.

4. **Compete (`#/compete`)**
   - **Live Battle (`#/compete/battle`):** 1v1 Best-of-Five head-to-head rooms via Cloudflare Workers & Durable Objects, synchronized scrambles, one-attempt-per-round enforcement, reconnect recovery, and local Battle History.
   - **Ghost Race (`#/compete/ghost`):** Async head-to-head racing against personal bests, historical solves, shared portable links, or Community Highlights.
   - **Challenges (`#/compete/challenges`):** Fixed-scramble sprints, Ao5 duels, PB hunts, daily UTC challenges, and portable challenge/ghost share links (`#aperm-share=...` / `?room=`).
   - **Community (`#/compete/community`):** Opt-in public solve highlights and fast solves feed backed by Cloudflare Durable Objects, with local ownership deletion tokens, publication status/retry controls, and zero forced social publishing.

5. **Progress & Data (`#/progress`, Settings)**
   - Summary metrics, selectable progression/rolling-average/distribution charts with accessible data tables, explicit Recording Session vs. Analysis Scope selection, session comparison, session archiving/management, and versioned JSON backup export + merge-only conflict-safe import.

## Engineering Commitments

- Explicit single-owner keyboard & pointer input coordination (`InputProvider`) and centralized activity/navigation guards (`ActivityProvider`, React Router hash routing).
- Local-first IndexedDB + `localStorage` persistence with strict preservation across upgrades; backend network calls stay opt-in for Battle and Community features.
- Strict deployment Content Security Policy compatibility (`default-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, `worker-src 'self' blob:`) and zero unrequested 3D chunk eagerly loaded on the Timer screen.
