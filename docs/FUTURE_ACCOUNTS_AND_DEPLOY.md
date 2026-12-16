# A Perm V3 — Deploy & Future Account Readiness

## 1. Deployable Built Frontend vs. Hosted Online Release

- **Deployable built frontend (`dist/`)**: Self-contained static PWA bundle (`npm run build`) with offline service worker, local IndexedDB storage for solves/sessions/practice/execution/favorites, and zero required authentication or telemetry. Verified locally via `vite preview` and CSP-injected Playwright checks.
- **Hosted online release (remaining launch requirements)**:
  - **Frontend host**: Set exact production domain, `VITE_MULTIPLAYER_URL`, and strict `Content-Security-Policy` (`public/_headers` / `vercel.json`) allowing only the exact Worker origin (`https://` and `wss://`) in `connect-src`.
  - **Cloudflare Worker (`worker/`)**: Provision `ROOMS` and `COMMUNITY` SQLite Durable Objects as configured in `worker/wrangler.toml`, set `CORS_ORIGIN` / `ALLOWED_ORIGINS` to the exact frontend origin, and configure any rate-limit or room-cleanup secrets.
  - **Operator & legal notices**: Verify `LegalPage.tsx` operator contact details, privacy notice (if any server-side logs or accounts are enabled), and third-party notices (`public/THIRD_PARTY_NOTICES.txt`, `public/licenses/alg-trainer-MIT.txt`, `public/algorithms/LICENSE-Logiqx.txt`).
  - **Post-deploy verification**: Follow the read-only smoke and operator sign-off in the [deployment runbook](DEPLOYMENT_RUNBOOK.md#4-verify-the-public-beta).

---

## 2. Future Optional Account Architecture (Not Implemented Yet)

A Perm remains local-first and fully functional without an account. When optional accounts are added later, keep them strictly decoupled from the anonymous local profile:

1. **Boundaries (`AccountSession` & `SyncAdapter`)**:
   - `AccountSession`: Manages optional sign-in state (`signedOut` | `signedIn` with `accountId`, token/session handle). Never required for Solve, Learn, Train, or local Race/Ghost.
   - `SyncAdapter`: Optional background transport interface (`pushOutbox`, `pullSinceCursor`) injected at the app shell level; no-op when signed out.
2. **Anonymous Local Profile & Sign-Out**:
   - All local records (solves, sessions, practice sessions, execution records, preferences) continue to live in IndexedDB under stable client-generated UUIDs (`id`) and `updatedAt` timestamps.
   - **Sign-out preserves local data**: Signing out clears only `AccountSession` credentials and sync cursor state; local IndexedDB records remain intact and usable offline.
3. **Consented, Idempotent Backup Merging**:
   - On first sign-in, prompt the user before merging existing local data into the account.
   - Merge using the existing backup v1 envelope and stable entity IDs (`id`) so repeated merges are idempotent.
4. **Outbox, Cursors, Conflicts & Tombstones**:
   - **Outbox**: Local mutations enqueue `{ entityType, entityId, op: 'upsert' | 'delete', revision, updatedAt }` into a dedicated outbox store.
   - **Cursors**: Incremental pulls use an opaque server `cursor` per account.
   - **Conflicts & Deletions**: Last-write-wins or revision-checked merge on `(entityType, id)` with explicit `deletedAt` tombstones so deletions propagate across devices without resurrecting deleted solves or sessions.
5. **Independent Publication Opt-In**:
   - Signing in for personal backup/sync must **not** automatically publish solves to community leaderboards or rooms. Community publication remains an explicit, separate opt-in.
6. **Essential Migration & Sync Tests**:
   - Before shipping accounts, add deterministic tests for: (a) signed-out → signed-in consented merge idempotency, (b) sign-out preserving local IndexedDB records, (c) outbox retry & cursor resume, and (d) tombstone deletion winning over stale client upserts.
