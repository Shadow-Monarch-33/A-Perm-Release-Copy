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
