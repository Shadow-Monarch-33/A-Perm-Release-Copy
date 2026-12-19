# Architecture

## App shell

`src/main.tsx` mounts the app. `src/v3/Aperm3App.tsx` and `src/v3/shell/V3Shell.tsx` provide the five main screens (Solve, Learn, Train, Race, Me). Routing uses React Router's hash router (`src/app/router.tsx`). `ActivityProvider` and `NavigationGuard` stop the user from navigating away during an active solve.

## Timing

`src/core/timer.ts` is a pure state machine (idle → arming → ready → running → stopped, plus inspection). `src/input/` turns keyboard and pointer events into timer actions through one input coordinator, so form fields and dialogs keep their normal keyboard behavior. Durations come from `performance.now()`; animation frames only redraw the display. Penalties (`core/penalties.ts`) never change the raw measured time.

## Data

Each feature has its own IndexedDB database and repository in `src/data/`, `src/practice/`, `src/execution/` and `src/challenges/`. Writes are transactional, and the UI updates only after a write completes. `data/backup.ts` and `data/backupImport.ts` export and merge everything as versioned JSON, with explicit conflict resolution.

## Accounts and sync

Accounts are optional. `src/accounts/` wraps Supabase auth (email OTP, Google, GitHub), scopes local repositories per user, and syncs with `syncEngine.ts`. Guest data stays in the local browser. Solves saved while signed in sync across devices using the same account, including offline solves once the device reconnects.

## Algorithms and practice

Case data lives in `src/algorithms/data/`; extra collections are imported through a pinned pipeline (`scripts/import-algs.ts`, documented in [ALGORITHM_IMPORTS.md](ALGORITHM_IMPORTS.md)). Diagrams are generated from cube state, not from hand-drawn images. Practice modes reuse the same verified case records.

## Multiplayer, challenges and Ghost Race

Live battles connect over WebSockets to a Cloudflare Worker (`worker/`). Each room is a Durable Object running an authoritative state machine with Best-of-5 scoring, server-side scrambles and disconnect handling.

Challenges and Ghost Race run locally (`src/challenges/`). A challenge fixes a set of scrambles. Attempts are reserved before timing starts, so a refresh records a DNF rather than a free retry. Results are shared as portable links that the other player imports and answers. A ghost carries only a total-time target, never invented splits. The community feed publishes opt-in highlights that pass per-event time thresholds, and the Worker validates them.

## PWA and native

`vite-plugin-pwa` precaches the app shell and asks before applying updates, deferring while a solve is active. `src/platform/` abstracts file save/share for web, Tauri and Capacitor. The native builds are scaffolds and have not been tested on Windows, iOS or Android.
