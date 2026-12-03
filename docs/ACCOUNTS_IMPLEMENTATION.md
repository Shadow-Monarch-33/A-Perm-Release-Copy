# A Perm 3 Optional Accounts & Private Offline Sync — Implementation Log

Branch: `feature/aperm-accounts` (base: `f4f224c`)
Archive reference verified: `prototype/aperm2-archive` at `1252684`
Plan reference: `/private/tmp/aperm-account-plan.4BlhQN/A-PERM-ACCOUNT-SYNC-PLAN.md`

---

## Milestone 1: Checkpoint, Inventory & V2 Affordance Removal

### Baseline Verification (at `f4f224c`)
- `npm run typecheck`: passed
- `npm run typecheck:worker`: passed
- `npm run lint`: passed
- `npm test`: 42 test files, 315 tests passed (40 files / 313 tests in sandbox; `tests/community-backend.test.ts` and `tests/multiplayer-backend.test.ts` passed outside sandbox where localhost port binding is permitted)

### Changes
- Removed the "Compare with A Perm 2" button (`v3-compare-v2-btn`) from `src/v3/me/MeView.tsx`, its `onCompareV2` callback from `src/v3/Aperm3App.tsx`, and the 4-line assertion tied to that button in `tests/browser/aperm3-prototype.spec.ts`.
- Retained `/v2/*` routes (`src/app/router.tsx`) and all V2 regression tests (`tests/browser/aperm2-*.spec.ts`).

### Storage & Persistence Inventory
1. **Solves**: `src/data/solves.ts` (`cubelab` IDB, `solves` store keyed by `id`), `src/hooks/useSolves.ts`, `src/v3/Aperm3App.tsx`, `src/App.tsx`.
2. **Sessions**: `src/data/sessions.ts` (`localStorage` `cubelab-sessions`), `src/hooks/useSessions.ts`.
3. **Favorites**: `src/algorithms/favorites.ts` (`localStorage` `cubelab-algorithm-favorites`, `cubelab-imported-favorites`), `src/algorithms/Algorithms.tsx`, `src/algorithms/components/InteractiveMethodWorkspace.tsx`, `src/imports/ImportedCollection.tsx`, `src/practice/Setup.tsx`, `src/v3/learn/CollectionGrid.tsx`, `src/v3/learn/CaseDetailView.tsx`.
4. **Practice**: `src/practice/repository.ts` (`cubelab-practice` IDB, `sessions` and `meta` stores), `src/hooks/usePractice.ts`, `src/practice/review.ts`.
5. **Execution**: `src/execution/repository.ts` (`cubelab-execution` IDB, `attempts` store with `variantKey` index), `src/execution/selection.ts` (`localStorage`), `src/hooks/useExecutionHistory.ts`.
6. **Device-only / Multiplayer / Community / Recovery**:
   - Preferences: `src/hooks/usePreferences.ts` (`localStorage` `cubelab-preferences`).
   - Challenges & Battles: `src/challenges/repository.ts` (`aperm-challenges` IDB + `aperm-challenge-stop-v1` `localStorage`), `src/data/battles.ts` (`aperm-battles` IDB), `src/multiplayer/client.ts` & `Multiplayer.tsx` (`sessionStorage` room creds/nicknames/attempt), `src/App.tsx` & `src/v3/Aperm3App.tsx` (`sessionStorage` `aperm-active-attempt-v1`).
   - Community owned tokens/quota: `src/challenges/communityApi.ts` (`localStorage`).
7. **Backup / Import / Reset**: `src/data/backup.ts`, `src/data/backupImport.ts`, `src/data/localReset.ts`, `src/components/DataTransfer.tsx`.

---

## Milestone 2: Local Account Partitioning, Atomic Outbox, Consent & Teardown

### Implemented Modules
- `src/accounts/types.ts`: `AccountScope`, `OutboxOperation`, `CanonicalRecord`, `ImportManifest`, `TransitionMarker`, `AccountSyncMeta`.
- `src/accounts/dto.ts`: Strict DTO allowlists (`toSolveDto`, `toSessionDto`, `toFavoriteDto`, `toPracticeDto`, `toExecutionDto`) and deterministic `stablePayloadEquals`.
- `src/accounts/accountDb.ts`: Per-account IndexedDB (`aperm-account-${accountId}`) with `entities`, `canonical`, `outbox`, and `meta` stores. Implements single-transaction `commitBatchAndOutbox`, `acknowledgeOutboxOps`, `applyPullPage` (replaying pending local ops over pulled canonical state), `resolveOutboxConflict`, and blocked-retry `deleteAccountDb`.
- `src/accounts/scopeManager.ts`: `ScopeController`, cross-tab `BroadcastChannel` generation/DB-close invalidation, crash-safe `TransitionMarker` (`aperm-account-transition-v1`) + boot recovery (`completePendingTransitionIfAny`), `deviceStorageKey` isolation (`aperm-device-${accountId}-*`), and `isIdentityChangeBlocked`.
- `src/accounts/scopedRepositories.ts`: Scoped solve, session, favorite, practice (active device-only vs finalized synced), and execution repositories.
- `src/accounts/guestImport.ts`: `previewGuestImport` and resumable, batch-atomic `executeGuestImport` with parent-session ordering, identical-record skipping, tombstone skipping, and conflict quarantine.

### Verification
- `npx vitest run tests/accounts-local.test.ts`: 6/6 tests passed.
- `npm run typecheck` & `npm run lint`: passed.

---

## Milestone 3: Local Supabase Postgres Sync Protocol

### Implemented
- `supabase/config.toml` & `supabase/templates/magic_link.html`: Isolated local Supabase project (`aperm_accounts_local`) on unique ports (`API 55421`, `DB 55422`, `Studio 55423`, `Mailpit 55424`) with 6-digit `{{ .Token }}` OTP templates for both `confirmation` and `magic_link`.
- `supabase/migrations/20261204000001_accounts_sync_schema.sql`: Private `aperm_sync` schema (`account_state`, `entities`, `operation_receipts`, `change_log`) with `FORCE ROW LEVEL SECURITY` and `auth.uid()` ownership policies; direct table DML revoked from `PUBLIC`, `anon`, and `authenticated`.
- `supabase/migrations/20261204000002_accounts_sync_rpcs.sql`: `SECURITY DEFINER` RPCs with pinned `search_path` (`sync_ensure_account`, `sync_push`, `sync_pull`, `sync_begin_delete`), `FOR UPDATE` account serialization, SHA-256 receipt idempotency, field-level CAS, atomic session+child tombstoning, bounded commit-order pagination, and inactive/deleted account gate.
- `tests/accounts-supabase.integration.test.ts` & `npm run test:supabase`: Real two-user (`alice` & `bob`) integration test against local Docker Supabase + Mailpit OTP delivery.

### Verification
- `supabase db reset` rebuilt from migrations and `tests/accounts-supabase.integration.test.ts` passed.

---

## Milestone 4: OTP Auth, Sync Engine, ME Profile & Account Management

### Implemented Modules
- `src/accounts/supabaseClient.ts`: Lazy-loaded `@supabase/supabase-js` client (`getSupabaseClient`), gated by `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`/`VITE_SUPABASE_PUBLISHABLE_KEY` (`isAccountSyncConfigured`); never loaded in guest mode.
- `src/accounts/syncEngine.ts`: `runSyncCycle` with `navigator.locks` tab coordination, `ScopeController` generation fencing, bounded push/pull pagination, `computeSyncStatus` (`On this device`, `Synced`, `N changes waiting`, `Offline`, `Needs attention`), and `maskEmail`.
- `src/accounts/AccountProvider.tsx`: React context managing boot crash-recovery (`completePendingTransitionIfAny`), OTP send/verify, background sync with backoff+jitter, `online`/`visibilitychange` triggers, consented import, conflict resolution, JSON account export, pending-work sign-out guard, and cloud account deletion (`sync_begin_delete`).
- `src/main.tsx`, `src/hooks/useSolves.ts`, `src/hooks/useSessions.ts`: Wired `AccountProvider` and scoped repositories across both V3 and V2 shells.
- `src/v3/me/MeView.tsx`, `src/v3/me/AccountDialog.tsx`, `src/v3/styles/v3.css`, `src/legal/LegalPage.tsx`: Warm V3 identity line, recent solves list, OTP sign-in/create flow, guest import preview, conflict resolution, export, sign-out guard, account deletion, and updated privacy notice.
