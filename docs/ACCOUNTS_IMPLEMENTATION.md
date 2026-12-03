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
