# A Perm 2.0 — Immutable Pre-Redesign Baseline (N01)

## 1. Repository State at Baseline

- **Working directory:** `/Users/ayaanahmed/Desktop/RubixApp`
- **Git branch:** `feature/multiplayer-phase9`
- **HEAD commit:** `59180b9` (`fix(battle): enforce single attempts and reliable round finalization`)
- **Uncommitted working-tree entries:** `401` total entries recorded verbatim in `work/aperm2/git-status-baseline.txt`
  - **Tracked modified screenshots (`outputs/`):** `373` + `1` untracked screenshot (`outputs/phase9/round-result.png` or similar under `outputs/`)
  - **Tracked modified source/test/config files (`16`):**
    - `playwright.production.config.ts`
    - `src/App.tsx` (Community publication queue, Challenges, Ghost Race, 6 destinations)
    - `src/algorithms/components/InteractiveMethodWorkspace.tsx`
    - `src/algorithms/data/roux.ts` (Roux LSE/FB/SB accuracy & 3D demo updates)
    - `src/components/Settings.tsx` (Community Sharing opt-in + Guest display name)
    - `src/components/Shell.tsx` (7-item mobile/sidebar nav including Challenges)
    - `src/data/preferences.ts` (`sharePublicSolves`, `publicDisplayName`)
    - `src/multiplayer/Multiplayer.tsx`, `src/multiplayer/RaceTimer.tsx`
    - `src/styles.css`
    - `tests/browser/phase5c-timer-redesign.spec.ts`, `tests/browser/production.spec.ts`
    - `worker/src/cfTypes.ts`, `worker/src/index.ts`, `worker/src/localDevServer.ts`, `worker/wrangler.toml`
  - **Untracked source/test/docs (`11` entries / directories):**
    - `docs/PHASE10.md`
    - `src/challenges/` (`Arena.tsx`, `Challenges.tsx`, `ChallengesLoader.tsx`, `GhostRace.tsx`, `challenges.css`, `communityApi.ts`, `eligibility.ts`, `engine.ts`, `generation.ts`, `repository.ts`, `sharing.ts`, `useChallenges.ts`)
    - `src/multiplayer/BattleModes.tsx`
    - `src/vite-env.d.ts`
    - `tests/browser/phase10.spec.ts`, `tests/browser/roux-3d.spec.ts`
    - `tests/challenges.test.ts`, `tests/community-backend.test.ts`, `tests/eligibility.test.ts`, `tests/roux-accuracy.test.ts`
    - `worker/src/CommunityDurableObject.ts`
- **Backup of pre-existing `outputs/`:** Saved to `work/aperm2/baseline-outputs-backup/`.

## 2. Current Destinations & Supported URL Entrypoints

- **Mounted application destinations in `src/App.tsx` (`Shell.tsx`):**
  - `timer` (`Timer`)
  - `analytics` (`Analytics`)
  - `algorithms` (`Algorithms`)
  - `practice` (`Practice` — Recognition, Recall, Execution)
  - `multiplayer` (`Battle` — `Live Battle` and `Ghost Race` + embedded `Community Highlights`)
  - `challenges` (`Challenges` — Single Sprint, Ao5 Duel, PB Hunt, UTC Daily)
  - `settings` (`Settings` modal dialog, rendered as 7th nav item)
- **Supported URL entrypoints:**
  - `/?room=XXXXXX` (`readInitialRoomParam()`) -> opens `multiplayer` Live Battle room join/reconnect
  - `/#aperm-share=<base64url>` (`initialShareType()`) -> parses portable `ghost` or `challenge` record and opens `multiplayer` Ghost Race or `challenges`
- **Known routing gap:** `Shell` navigation uses `window.history.pushState({ destination }, "", window.location.href)` (same-URL entries); reloading drops destination back to `timer`.

## 3. Data & Persistence Namespaces (Immutable Identities)

### IndexedDB Databases
| Database | Object Store(s) | KeyPath / Index | Owner Module |
| --- | --- | --- | --- |
| `cubelab` | `solves` | `keyPath: "id"` | `src/data/solves.ts` |
| `cubelab-practice` | `sessions`, `meta` | `keyPath: "id"` (`sessions`), out-of-line `"latest"` (`meta`) | `src/practice/repository.ts` |
| `cubelab-execution` | `attempts` | `keyPath: "id"`, index `variantKey` | `src/execution/repository.ts` |
| `aperm-challenges` | `entries` | `keyPath: "definition.id"` | `src/challenges/repository.ts` |
| `aperm-battles` | `battles` | `keyPath: "matchId"` | `src/data/battles.ts` |

### `localStorage` Keys
- `cubelab-preferences` (version 1 preferences including `theme`, `holdMs`, `inspectionEnabled`, `sharePublicSolves`, `publicDisplayName`, `currentEvent`, `sidebarCollapsed`)
- `cubelab-theme` (legacy fallback read in `readPreferences`)
- `cubelab-sessions` (version 1 `SessionsState`: sessions array & `selectedByEvent`)
- `cubelab-algorithm-favorites` (`{ version: 1, caseIds }`)
- `cubelab-imported-favorites` (`string[]` of `import-logiqx-*` IDs)
- `cubelab-execution-selection` (`{ version: 1, family, caseId, variantId }`)
- `aperm-challenge-stop-v1` (Challenges stop-recovery journal; must not be included in ordinary exports)
- `aperm-owned-public-solves-v1` (Community publication deletion tokens — **secrets**; must never be included in ordinary portable backups)
- `aperm-pub-quota-v1` (24-hour client-side publication quota log)

### `sessionStorage` Keys (Transient / Ephemeral — Never Exported)
- `aperm-active-attempt-v1` (Solo reload-recovery detection)
- `aperm-mp-creds-<ROOM>`, `aperm-mp-last-room`, `aperm-mp-nickname` (Live Battle credentials)
- `aperm-battle-pending-sub-v1`, `aperm-battle-confirmed-sub-v1`, `aperm-battle-active-attempt-v1` (Live Battle round attempt recovery)

## 4. Feature & Input Contracts Baseline

- **Timing engine (`src/core/timer.ts`):** Pure state machine (`idle`, `inspection-start`, `inspecting`, `arming`, `ready`, `running`, `stopped`), `performance.now()` timing, configurable `holdMs` (200/300/500), 15s WCA inspection (+2 >= 15.000s, DNF >= 17.000s), any-non-modifier-key stop (`isStoppableKeyEvent`).
- **Observed keyboard/input ownership issues documented at baseline (tested in `tests/browser/aperm2-baseline.spec.ts`):**
  1. Each timer surface installs its own global `window`/`document` listeners (`useTimer.ts`) while visited screens remain mounted in `App.tsx`.
  2. `useTimer.ts` relies on `pointerFocus`/`pointerTarget` heuristics; `Execution.tsx` layers extra `capture` + `queueMicrotask` + `requestAnimationFrame` focus stealing.
  3. `PuzzleSelector` and `SessionSelector` render manual `role="dialog"` popovers without `data-timer-shortcuts="off"` or full input isolation; clicking inside `.puzzle-popover` allows `Space` to arm the underlying Solo timer.
  4. `TimerFace` carries `role="button"` and `tabIndex={0}` without `Enter` key activation.
  5. `useTimer.ts` `keyup` does not check `shortcutScope` identically to `keydown`.
  6. `OfficialScrambleModal.tsx` and `InteractiveMethodWorkspace.tsx` 3D demo modal use hand-built `role="dialog"` overlays instead of native `<dialog>`.
- **Community & Worker (`worker/src/CommunityDurableObject.ts`, `src/challenges/communityApi.ts`):**
  - Opt-in highlight publication (`pb`, `near_pb`, `fast`), DNF exclusion, 24h client quota, token-authenticated DELETE, and `fetchCommunitySolves` feed filtering (currently lacks request cancellation / latest-request sequence check).
  - `PRODUCT.md` and `DESIGN.md` are out of date relative to Battle, Ghost Race, Challenges, and Community (retained untouched until N06 per task scope).

## 5. Baseline Verification Results

### Static Checks & Unit Tests
| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| Frontend TypeScript | `npm run typecheck` | **PASSED** | 0 errors |
| Worker TypeScript | `cd worker && npm run typecheck` | **PASSED** | 0 errors |
| ESLint | `npm run lint` | **PASSED** | 0 warnings/errors |
| Vitest | `npm test` | **PASSED** | 31 files, 245/245 tests passed |
| Production Build | `npm run build` | **PASSED** | Built cleanly to `dist/` |

### Browser & Production Suites
| Suite | Command | Outcome | Notes |
| --- | --- | --- | --- |
| Production CSP Suite | `PLAYWRIGHT_PROD_PORT=4175 npm run test:production` | **PASSED** | 9/9 passed (isolated port 4175) |
| A Perm 2.0 Baseline Probe | `npx playwright test tests/browser/aperm2-baseline.spec.ts` | **PASSED** | 4/4 passed (1 smoke + 3 `test.fail` defect probes reproducing baseline Space/Enter/URL bugs) |
| Legacy Browser Suite (initial run with `.env.local` LAN IP) | `npx playwright test` (20 spec files) | **104 passed, 7 failed** | All 7 failures were `Could not reach the multiplayer server` caused by `.env.local` overriding `VITE_MULTIPLAYER_URL` to an unreachable LAN IP; zero logic failures |
| Legacy Multiplayer & Community Specs (with `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003`) | `npx playwright test tests/browser/phase9-multiplayer.spec.ts tests/browser/phase9-2-timer-battle.spec.ts tests/browser/phase10.spec.ts` | **PASSED** | 15/15 passed against isolated local worker on port `6003` (`111/111` total across all 20 legacy specs) |

> **Environment Note:** `.env.local` exists in the repo root and sets `VITE_MULTIPLAYER_URL` (23 chars, non-localhost `http://` LAN IP). Per safety rules, `.env.local` is preserved unmodified; automated browser runs pass `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003` to the test dev server so local worker tests reach `127.0.0.1:6003` reliably.
> **Artifact Preservation:** Pre-existing `outputs/` PNGs were backed up to `work/aperm2/baseline-outputs-backup/` before test runs and restored byte-for-byte afterward.

### Environment Toolchains Recorded at Baseline
- **Available:** Node `v24.21.0`, npm `11.19.0`, Rust/Cargo `1.98.1`, Xcode `26.6` (`17F113`), Google Chrome (via Playwright `channel: "chrome"`).
- **Unavailable on this host:** CocoaPods (`pod`), Android SDK (`adb`, `sdkmanager`), Windows host/WebView2.

### Baseline Screenshots
Captured under ignored `work/aperm2/baseline/`:
- `work/aperm2/baseline/timer-desktop-light.png`
- `work/aperm2/baseline/algorithms-desktop-light.png`
- `work/aperm2/baseline/timer-mobile-dark.png`
