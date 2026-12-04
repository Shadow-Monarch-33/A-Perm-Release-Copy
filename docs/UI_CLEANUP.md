# A Perm 3 — Calm UI Cleanup Log

Branch: `design/aperm-calm-ui` (base: `e98d46e`)

## Milestone 1: Global Shell, Auth Modal & Right-Side Account Drawer

### Changes
- **Top bar (`src/v3/shell/V3Shell.tsx`, `src/v3/Aperm3App.tsx`)**:
  - Added globally visible distinct **Log in** (`v3-topbar-login-btn`) and **Sign up** (`v3-topbar-signup-btn`) actions for guest users when account sync is configured, alongside preserved theme (`v3-theme-toggle`) and Settings (`aria-label="Settings"`) controls across all five views (`Solve`, `Learn`, `Train`, `Race`, `Me`). Hidden during active solves (`receded` / `locked`).
  - Replaced guest auth + theme/settings buttons with a single **Account** button (`v3-topbar-account-btn`) for signed-in users that opens the right-side Account Drawer.
  - Removed duplicate prominent `Sign up` / `Log in` buttons from `MeView.tsx`; kept the calm `"On this device"` / masked-email identity line and `"Manage account"` trigger (`v3-me-account-btn`).
- **Right-Side Account Drawer (`src/v3/me/AccountDrawer.tsx`)**:
  - Organized into four clear sections: **Profile & Sync** (masked email, sync status, Sync now, conflicts, consented guest import), **Appearance** (Theme toggle), **Settings** (Preferences & Backup, JSON export, collapsible account deletion with fresh email OTP), and **Sign out from this device** anchored at the bottom with pending-work guard.
- **Auth Modal (`src/v3/me/AccountDialog.tsx`) & Accessibility (`src/v3/components/useDialogFocus.ts`, `src/v3/styles/v3.css`)**:
  - Official multicolor Google `G` and recognizable GitHub mark on a distinct tinted surface (`v3-oauth-btn`).
  - Removed long explanatory paragraph from auth entry (kept storage/consent copy at guest import), replaced `"Continue on this device without an account"` with quiet `"Continue as guest"`, and removed repeated `"Not configured in this preview"` captions in favor of truthful disabled/`aria-disabled`/`aria-describedby` state.
  - Added keyboard focus trap, `Escape` close, focus restoration, subtle `backdrop-filter: blur(6px)`, smooth entrance animations, `overscroll-behavior: contain`, and `prefers-reduced-motion: reduce` support.

## Milestone 2: Per-Screen UX Hierarchy & Mobile Polish

### Changes
- **Consistent Screen Subtitles & Hierarchy**:
  - `src/v3/learn/LearnHome.tsx`, `src/v3/train/TrainView.tsx`, `src/v3/race/RaceView.tsx`, `src/v3/me/MeView.tsx`: Tightened screen subtitles to concise single-line descriptions while preserving all Living Cube previews, methods, collections, training modes, race cards, and analytics.
- **Mobile 320px / 390px Polish (`src/v3/styles/v3.css`)**:
  - Ensured `.v3-solve-context`, `.v3-race-hero-actions`, `.v3-race-join-form`, `.v3-race-code-input`, and `.v3-hero-method-tile` wrap and scale cleanly at `320px` and `390px` with zero horizontal overflow.

## Milestone 3: Verification & Review Preview

### Verification Results (Observed)
- `npm run typecheck`: passed
- `npm run typecheck:worker`: passed
- `npm run lint`: passed
- `npx vitest run --maxWorkers=2`: 44 passed, 1 skipped (`tests/accounts-supabase.integration.test.ts` gated by `RUN_SUPABASE_TESTS=1`); 325 passed, 1 skipped
- `npm run build` & `npm run check:release`: passed (62 chunks scanned, `dist/sw.js` generated with 73 precache entries)
- `RUN_SUPABASE_E2E=1 npx playwright test --config playwright.accounts.config.ts` (built PWA with local Supabase `127.0.0.1:55421`): 1/1 passed (guest top-bar Sign Up / Log In across all 5 views, 320px modal + `Continue as guest` + focus restore, `shouldCreateUser: false` non-creation, signed-in right-side Account Drawer + theme toggle + `Escape` focus restore, two-context solve/Learn/Train sync, V2 signed-in guard, cross-tab `BroadcastChannel` sign-out, and genuine Edge Function deletion)
- `NO_PROXY=127.0.0.1,localhost npm run test:e2e:gate`: 72 passed, 1 skipped (`accounts-sync.spec.ts`), 1 timing flake on `aperm2-battle.spec.ts:516` which passed 6/6 on immediate re-run (`npx playwright test --config playwright.gate.config.ts tests/browser/aperm2-battle.spec.ts`)
- `NO_PROXY=127.0.0.1,localhost npm run test:production`: 11/11 passed

### Local Review Preview
- Isolated localhost preview: `http://localhost:4173/` (with local Supabase on `http://127.0.0.1:55421` and Edge Function `delete-account` served locally)

## Post-Review Acceptance Fixes

- **Sign-out export & pending/conflict guards (`src/v3/me/AccountDrawer.tsx`, `src/accounts/AccountProvider.tsx`)**:
  - `handleExport()` returns a boolean success/failure result; `export_then_remove` aborts sign-out and keeps the drawer open if export fails.
  - `signOut("sync_first")` verifies `AccountDatabase.listOutbox()` is empty before purging the account scope, keeping the drawer open if queued or conflicted work remains.
- **Production OAuth provider gating (`src/accounts/supabaseClient.ts`, `src/v3/me/AccountDialog.tsx`)**:
  - Production builds show only configured social providers and hide the social section + `"or with email"` divider when none are configured (preserving email OTP).
  - Disabled Google/GitHub demo buttons remain visible only in dev or when `VITE_SUPABASE_OAUTH_PREVIEW=true`.
- **Verified (`accounts-sync.spec.ts`)**: Production-build auth modal hides unconfigured OAuth providers/divider; `sync_first` with conflict and failed `export_then_remove` keep the Account Drawer open with error alerts without purging.

## Milestone 4: Genuine 5-Screen Structural & Visual Hierarchy

- **Shared Hierarchy Primitives (`src/v3/styles/v3.css`)**: Added `.v3-group-label`, `.v3-surface-card`, `.v3-surface-muted`, and `.v3-context-strip`.
- **Solve (`src/v3/solve/SolveView.tsx`, `src/v3/styles/v3.css`)**: Restrained top utility bar as `.v3-context-strip` and framed Scramble + `SolveStage` inside single-column `.v3-solve-workspace` using `align-items: safe center` / `justify-content: safe center` and `min-height: min-content` so shorter `1280×720` desktops never overflow upward into the scramble or overlap the Living Cube.
- **Learn (`src/v3/learn/LearnHome.tsx`)**: Split into three scan-order tiers (`Core Methods`, `Quick Case Sets` on `.v3-surface-muted`, and `More Methods` disclosure).
- **Train (`src/v3/train/TrainView.tsx`)**: Grouped mode tabs + collection/family/10Q controls into `.v3-train-setup.v3-surface-muted` and framed the active exercise room in `.v3-train-workspace.v3-surface-card`.
- **Race (`src/v3/race/RaceView.tsx`)**: Separated `Live Multiplayer` (`v3-surface-card` with accent border) from `Solo & Community` (`v3-surface-muted` tiles).
- **Me (`src/v3/me/MeView.tsx`)**: Grouped key stats + Recent Solves in `.v3-me-primary-flow`, placed Session/Training/Battles recap in `.v3-me-recap-section` (`.v3-surface-muted`), and grouped Analytics & Tools below.
- **Paired Auth Controls & Jolt-Free Modal (`src/v3/styles/v3.css`, `src/v3/me/AccountDialog.tsx`)**: Paired `Sign up` and `Log in` top-bar buttons with matching height/radius/padding/font/focus-visible ring; added `.v3-auth-panel` subtle `140ms` swap transition (honoring `prefers-reduced-motion: reduce`).
- **Email + Password Auth & Recovery (`supabase/config.toml`, `supabase/templates/recovery.html`, `src/accounts/AccountProvider.tsx`, `src/v3/me/AccountDialog.tsx`)**:
  - Replaced email-code-only entry with real Supabase email/password sign-up (`signUp` + 6-digit email confirmation `verifyOtp(..., type: "signup")` before entering signed-in scope or importing), password login (`signInWithPassword`), and non-enumerating password recovery (`createEphemeralSupabaseClient` with `persistSession: false`, `autoRefreshToken: false`, isolated `storageKey`, `resetPasswordForEmail` + 6-digit `recovery.html` OTP + `verifyOtp(..., type: "recovery")` + `updateUser({ password })` so recovery never touches the main browser session).
  - Gave auth modal field groups (`.v3-auth-field`), primary actions, cross-links, OAuth section, and `Continue as guest` footer explicit breathing room across `320px`, `390px`, and desktop.

## Milestone 5: Lighter Warm Neutral Masked/Inactive Cube Pieces

- **Shared `--cube-unoriented` Token (`src/v3/styles/v3.css`)**: Updated `--cube-unoriented` from `#181a17` to `#4b4f47` (light) and `#444840` (dark) so masked/inactive pieces on OLL/PLL/CMLL/F2L/ZZ/LBL diagrams are slightly lighter warm neutrals while staying distinct from active stickers and `#383b35`/`#40443d` outlines.
- **2D & 3D Renderers (`src/v3/cube/stagePresets.ts`, `src/v3/cube/MaskedCubeNet2D.tsx`, `src/v3/cube/TactileCube3D.tsx`, `src/algorithms/colors.ts`)**: Wired `"N"` masked stickers to `var(--cube-unoriented, #4b4f47)` and updated `CUBE_STICKER_HEX.N` / TwistyPlayer neutral recolor to `#4b4f47` / `0x4b4f47`, leaving real scramble colors and cubie housing unchanged.
  - Preserved fresh email OTP requirement for account deletion, existing account isolation/outbox, and lower-priority configured OAuth + quiet `Continue as guest` option.
