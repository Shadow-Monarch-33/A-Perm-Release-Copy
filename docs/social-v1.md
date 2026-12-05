# A Perm Social V1

## Source checkpoint

The latest application source was `design/aperm-calm-ui` at `62bb90a3aeff0aa0a0db5ed20d2d52dd73bb7f29`, not the original RubixApp prototype. Social V1 branched there into its own worktree. Nothing was staged or untracked in the original checkout; the single tracked local change was the local OAuth enable flag. That change and ignored credentials stayed in the original checkout.

## Architecture and order

1. Keep Supabase Auth and its stable account IDs. Extend the existing private profiles, avatar storage, status/expiry, and sync records; don't introduce another identity provider. Keep older opt-in UUID profile links supported separately from the new handle route, but don't let the old route bypass new privacy controls.
2. Put graph mutations in transaction-scoped RPCs. A follow is directional; a friendship is one canonical pair. Serialize updates for the same pair so crossed requests and blocks cannot leave conflicting rows.
3. Add handle profiles, privacy, search, lists, and notifications inside Profile, not a sixth destination. Scope realtime inbox invalidation to its recipient and refetch only authorized data. Publish only opted-in aggregates from synced solves, never raw records or IndexedDB.
4. Use the existing Battle room and normal join protocol. A room pseudonym isn't a Supabase ID and must never be used as one. Deliver an invite only after the existing multiplayer service is reachable, and recheck recipient, relationship and expiry before normal join.
5. Test on a separate local stack with real accounts, then run browser and existing regressions. Do not push, merge, or deploy.

Primary references: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [database functions and privileges](https://supabase.com/docs/guides/database/functions), [Realtime Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes), and [PostgreSQL 15 transaction locking](https://www.postgresql.org/docs/15/explicit-locking.html).

## Validation and production boundary

Use the migrated local database, not the normal local account stack or a hosted database. Use test-only identities and a separate frontend origin so browser auth and offline history cannot mix. Do not copy the original checkout's OAuth flags, active credentials, or data into testing.

Before a future release, rehearse the migrations in order on a private staging database and validate grants, old profile links, deletion, avatars, notification permissions, and a two-account Battle invite. Stage real hosting separately; production CSP must permit only the chosen Supabase HTTPS/WSS and Battle HTTPS/WSS endpoints, and no front-end variable may contain a privileged key. Do not apply database migrations or configure production without approval.

### Data and rollout

| Migration | Purpose |
| --- | --- |
| `20261205000009_social_graph.sql` | Private Social profile/settings, handle history, directional follows, canonical friendships, blocks, notifications, and rate limits. Only an owner can read their Realtime invalidation signal. |
| `20261205000010_social_projections.sql` | Gated profiles, list/search and counts, legacy UUID-card compatibility, selected avatars, presence and aggregate account stats. |
| `20261205000011_social_battle_invites.sql` | Service-only invitation transactions, friendship and block checks, and single-use acceptance with a ten-minute expiry. |

No Social profiles are created during migration. A new Social profile is private and hidden from search until its owner opts in. Everyone, accepted followers, friends, and only the owner are separate audiences; a pending request never confers access. A block hides social data from the other signed-in account, removes both directions of the relationship, and revokes its outstanding invites. A signed-out visitor can still see data deliberately published to everyone. Invitations use a fresh 3×3 room by default; ordinary room links remain unchanged. The room code is not included in the inbox data.

The existing Community, Ghost, Challenge and Battle entries that only store a nickname do not identify an authenticated social profile. These remain unlinked. No name-matching heuristic or account association is used. Guest solves, raw scrambles, private email, and last-seen timestamps aren't published. Synchronized stats are self-recorded, not certified competition results.

### Local-only friend Battle verification

The bridge accepts requests only from the isolated local environment. On this branch use a disposable Supabase test project with API on 56421, Postgres on 56422, Mailpit on 56424, a local Battle worker on 6143, and Vite on 6142. Start with a fresh temp directory, copying only the tracked Supabase config, migrations, templates, and functions. Give that config a unique project ID, change all `5542*` ports to their `5642*` equivalents, and use `6142` for the auth callback. Do not copy a user's OAuth settings or env files from a running checkout.

1. Use `supabase --workdir "$LAB" start` for the isolated project (exclude Edge Runtime if you're running it separately). Install using `npm ci`. Start the in-memory local Battle worker with `MP_PORT=6143 npm run dev:multiplayer`.
2. The CLI injects the isolated Edge Function credentials. Use only the local flag `APERM_ISOLATED_SOCIAL_BATTLE=true` in the isolated Edge Function environment. Add `[functions.social-battle]` with `verify_jwt = false` to the **temporary** config; the function then verifies each caller against that project's Auth server. The only worker address accepted by the function is `http://host.docker.internal:6143`. Serve the functions in the isolated workdir.
3. Start Vite on 6142 with `VITE_SUPABASE_URL=http://127.0.0.1:56421`, the stack's **public** anon key, and `VITE_MULTIPLAYER_URL=http://127.0.0.1:6143`. Use Mailpit to verify any local test-account signups. In Profile → Find cubers, create a handle for both test identities and turn on discoverability if you want to search for them.
4. Optional checks: `npm run typecheck`, `npm run typecheck:worker`, `npm run lint`, `npm test`, `npm run build`, and `npm run check:release`. The isolated Playwright social test requires `PLAYWRIGHT_BASE_URL=http://127.0.0.1:6142`, `SOCIAL_SUPABASE_URL=http://127.0.0.1:56421`, and `SOCIAL_SUPABASE_ANON_KEY`; set `RUN_SOCIAL_BATTLE=1` to include invites.

The local invite bridge is intentionally disabled in a production build. A production rollout needs a separately authorized hosted bridge design, correct public application/Supabase/Worker origins, and two real staged accounts with no production data. Leave the existing app and databases untouched if the staged checks fail.

### Verification evidence

- Seven real-Auth graph and privacy integration checks: opt-in activation, independent relationships, private approval, concurrent and crossed requests, role-scoped reads, anonymous/private boundaries, block, rename, account deletion, exact avatar download without listing, aggregate timing, and recipient-only Realtime updates. Separate pagination fixture checked disjoint 20 + 3 pages and rolled back.
- A real local invitation API check used three separate identities. The invitee joined the same native room, the unrelated account could not use the invite, and the recipient could not replay it. Native reconnect still worked.
- Three-account Playwright scenario checked discovery, follow, friendship, friends-only synced stats and heatmap, live invitation/join, guest sign-in prompt, and private follow approval. Desktop and mobile light/dark screenshots use only fictional accounts and solves.
- 407 unit tests; 48 targeted browser regressions; plus the existing auth/sync API check, three hosted-style local account/profile browser checks, and the full built-preview account flow (including offline reload, sign-out, and deletion). TypeScript, worker typecheck, lint, build, and CI release checks passed.
- A clean disposable shadow replay applied all migrations from 01 through 11 and found no Social schema drift. The existing Mac preview database and local OAuth settings stayed untouched.

Nothing was pushed, merged, or deployed.
