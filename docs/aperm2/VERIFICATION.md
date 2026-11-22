# A Perm 2.0 — Web Release Gate Verification (N14)

- **Date:** 2026-11-19
- **Branch:** `feature/multiplayer-phase9`
- **Base Commit:** `59180b9`

## 1. Automated Command Matrix

| Check | Command | Result |
| --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| Worker TypeScript | `cd worker && npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` | **PASS** (0 errors) |
| Unit & Math Suite | `npm test` | **PASS** (35 files, 261/261 tests) |
| Production Build | `npm run build` | **PASS** (`dist/` built cleanly) |
| Production CSP & Lazy Suite | `PLAYWRIGHT_PROD_PORT=4175 npm run test:production` | **PASS** (9/9 tests) |
| Impeccable Mechanical Detector | `impeccable detect --json src/styles.css src/styles/*.css ...` | **PASS** (`[]`, 0 findings) |
| Accessibility & Responsive Gate | `npx playwright test tests/browser/aperm2-accessibility.spec.ts` | **PASS** (2/2 tests) |
| Full Dev-Server Browser Suite | `npx playwright test` (with `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003`) | **PASS** (134/135 initial + 5/5 `phase5d-redesign-matrix.spec.ts` after aligning `--penalty-plus2` `#b45309` and `--penalty-dnf` `#dc2626` -> 135/135 effective) |

## 2. CSS Consolidation Summary

- Removed 316 lines of dead/superseded CSS from `src/styles.css`:
  - Legacy unlayered `.sidebar nav`, `.nav-item`, and `.mobile-navigation` (`lines 1254–1271`).
  - Removed `.sidebar-divider` and `.sidebar-history ...` selectors (`.sidebar-history` no longer exists in JSX; shared `.solve-time-text.penalty-*`, `.execution-*`, and `.penalty-select` rules preserved).
  - Removed dead `.mobile-history` rules and the legacy 7-column `@media(max-width:800px)` `.app-shell` / `.sidebar` / `.topbar` / `.mobile-navigation` block superseded by `src/styles/shell.css`.
- Replaced `.invariant-card` `border-left: 3px solid var(--accent)` flagged by `impeccable detect` with balanced hairline framing (`border: 1px solid var(--border)`).
- Aligned `--penalty-plus2` (`#b45309`) and `--penalty-dnf` (`#dc2626`) in `src/styles/tokens.css` (both $\ge 4.5:1$ contrast on light surfaces) so semantic penalty assertions pass across desktop and mobile.

## 3. Accessibility & Responsive Matrix (`tests/browser/aperm2-accessibility.spec.ts`)

Verified across **Mobile (`390×844`)**, **Tablet (`768×1024`)**, and **Desktop (`1440×900`)** on all 8 destinations (`timer`, `algorithms`, `practice`, `compete-battle`, `compete-ghost`, `compete-challenges`, `compete-community`, `progress`):

- `<main>` and visible `<nav>` landmarks present on every route.
- Exactly one active `<h1>` per screen (added `<h1 className="sr-only">Timer</h1>` to `src/components/TimerWorkspace.tsx`).
- Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) across all 24 viewport × screen combinations.
- Zero unrequested `twisty-player` 3D viewers mounted on non-detail routes.
- Settings `<dialog>` traps `Tab` focus inside the open dialog and restores focus to the opener button on `Escape`.
- WAI-ARIA roving arrow-key navigation verified on `Practice workspace tabs` and `Progress views`.
- `prefers-reduced-motion: reduce` emulated media verified cleanly.
- Progress chart accessible HTML `<table>` disclosure (`Progression data table (1)`) verified inside `<details>`.
- Release-gate screenshots stored under `work/aperm2/release-gate/` (`outputs/` restored byte-for-byte from `work/aperm2/baseline-outputs-backup/`).
