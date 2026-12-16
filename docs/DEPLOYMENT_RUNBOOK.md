# A Perm public beta release

A green local build does not mean the public beta is live. The full release
includes Vercel (SPA/PWA), Cloudflare Workers and Durable Objects (Battles and
Community), and Supabase (sign-in, sync and Social). Keep the timer available
without an account. Learn is marked Coming Soon in the launch build. Lesson
links, including the legacy Algorithms library, show “Lmao nice try.” The
lesson interfaces are not bundled. Training diagrams, shared case data and
existing practice records are still available. The lesson source stays in
the repository for development.

## 1. Confirm the production targets

- Pick one stable HTTPS app origin and a separate HTTPS Race Worker origin.
  Existing staging origins and test users are not production. A custom domain
  is optional if the chosen hosting URLs are stable and under operator control.
- Use a dedicated production Supabase project, with a separately isolated
  staging project for tests. Verify project IDs before any migration or secret
  command; never reset a linked database or seed production with test accounts.
- Supply the public operator name, effective date and monitored privacy and
  abuse email addresses. These appear in the app. Verify someone actually
  receives messages there before launch. The notice is a beta disclosure, not
  a certification of legal compliance; review it against the real setup and
  obtain qualified review where necessary, including operator responsibilities,
  jurisdiction and applicability to minors. The preview deliberately does not
  publish placeholder addresses or imply that it accepts reports without a
  working contact channel.

## 2. Configure hosted accounts

1. Review and apply the checked-in migrations in order to the approved project.
   Review the schema changes and the backup/restore plan before any live write.
   Provision `delete-account`, `username-password`, and `social-battle` from
   `supabase/functions/`. Deploy `social-battle` with `--no-verify-jwt` as
   it validates the caller with Supabase Auth inside the function. The
   username endpoint accepts a sign-in request and the deletion function
   verifies both the caller and a fresh email code.
2. Set the Auth Site URL and exact redirects to the app origin. Set up
   [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for public
   delivery and confirm both signup and recovery templates include
   `{{ .Token }}`. Verify real delivery to an external test address. Enable
   Google/GitHub only if their credentials and hosted callbacks are configured.
3. In Supabase function secrets, set `APERM_SOCIAL_BATTLE_ORIGIN` to the app
   origin and `APERM_SOCIAL_BATTLE_WORKER_URL` to the Worker origin. Set
   `APERM_SOCIAL_ROOM_PROOF_KEY` to the same generated secret used as
   `SOCIAL_ROOM_PROOF_KEY` in the Worker. The proof is not a frontend value.

## 3. Configure and build

Use ignored `.env.production.local` for a local release rehearsal or the
deployment environment on Vercel. Never put an SMTP password, Supabase service
role key, Cloudflare token, admin token, or room proof key in any `VITE_*`
variable: Vite makes these variables public.

| Setting | Value |
| --- | --- |
| `VITE_MULTIPLAYER_URL` | Exact HTTPS Worker origin, no path |
| `VITE_SUPABASE_URL` | Exact HTTPS production Supabase origin |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Project publishable key (legacy `VITE_SUPABASE_ANON_KEY` is an alternative) |
| `VITE_SOCIAL_BATTLE_ENABLED` | `true` |
| `VITE_SOCIAL_ROOM_PROOF` | `true` |
| `VITE_LEGAL_OPERATOR_NAME` | Public operator name, not a placeholder |
| `VITE_LEGAL_PRIVACY_EMAIL`, `VITE_LEGAL_ABUSE_EMAIL` | Working contact addresses |
| `VITE_LEGAL_EFFECTIVE_DATE` | Actual beta effective date in `YYYY-MM-DD` |
| `PROD_ALLOWED_ORIGINS` | Exact approved frontend HTTPS origin |

Run `npm run prepare:origins` in the release checkout with the approved origins.
Review and save the config-only diff: it aligns Vercel and fallback CSP
`connect-src` with Supabase and Race HTTPS/WSS (including realtime inbox
updates), and sets the Worker’s production frontend origin. Do not copy a staging allowlist into production
or use a wildcard. Confirm preview and production builds have the intended
origin-specific configuration.

For Cloudflare, use the named production environment and verify both
`ROOMS` and `COMMUNITY` bindings and all Durable Object migration tags.
[Bindings do not inherit automatically](https://developers.cloudflare.com/durable-objects/reference/environments/).
Install `ADMIN_MODERATION_TOKEN` and `SOCIAL_ROOM_PROOF_KEY` as Worker
secrets. Configure and verify rate limits for room creation/join, WebSocket
upgrades, public highlights, and the moderation route before public traffic.
Protect the moderation route and restrict who can access its secret.

Use Node 22 or newer. Workbox 7.4.1 still pins the older glob line; the
scoped override in package.json keeps its build-time matcher patched.
Remove the override when Workbox accepts a fixed glob release, then run
both npm audits and verify the precache and offline reload again.

Run the gates with the intended config:
```sh
npm ci
npm run typecheck
npm run typecheck:worker
npm run lint
npm test
npm run test:e2e:gate
npm run build:release
npm run test:production
npm run check:release:prod
```

Use Vite on Vercel, output directory `dist`, and the release build command
specified by this repository. Check that the deployed headers include the
intended CSP; under preview and production authentication, only the expected
frontend, Worker and Supabase origins should be used.

## 4. Verify the public beta

Run this only after an operator has approved the three target origins and
deployed to them. The shell variables below must already contain the exact
production values from section 3; the smoke script does not read `.env` or
need any credentials.

```sh
export FRONTEND_URL="$PROD_ALLOWED_ORIGINS"
export API_URL="$VITE_MULTIPLAYER_URL"
export SUPABASE_URL="$VITE_SUPABASE_URL"
npm run smoke:deploy
# For a repeatable, read-only uptime check:
npm run smoke:deploy -- --health-only
```

The full smoke checks the app and Worker TLS certificate trust and expiry
(at least seven days remaining), same-host HTTP→HTTPS redirects, frontend
security headers, exact HTTPS/WSS origins in the browser policy, Worker health
and CORS, app/manifest/service-worker files, required notices/dataset, and the
[branded HTTP 404](https://vercel.com/docs/routing/custom-404-pages). It does not
create rooms, modify Community content, sign in, send mail, or access Supabase
records. It makes no request to Supabase itself. The health-only command checks
the frontend HTML and the Worker’s health JSON/CORS and returns a nonzero exit
code on failure. Use a current Node 22 (at least 22.15) or newer environment with normal certificate
validation. A passing smoke does not verify database or Durable Object health,
browser authentication, or the WebSocket round trip.

The full smoke also checks the Node-observed issuer path on the app and Worker
for ECDSA P-256 keys in CA certificates. [Chrome](https://blog.google/security/keeping-https-connections-safe-in-chrome/)
and [Edge](https://blogs.windows.com/msedgedev/2026/12/04/post-quantum-certificate-changes-coming-to-microsoft-edge/)
plan to stop trusting affected public CA chains by March 15, 2027. The CA
restriction does not target the server leaf key or the negotiated TLS key
exchange. Chrome explicitly excludes locally trusted private PKIs.
The script stops full sign-off if it finds an
affected CA or cannot inspect an issuer path to a local trust anchor. Ask
the managed hosting provider to verify its public chain if flagged or
inconclusive. Separately verify the managed Supabase host’s public chain with
its provider. Record the browser results and repeat after a certificate
rotation: Node’s observed path is not a guarantee of Chrome/Edge compatibility
or proof of post-quantum TLS. Health-only mode does not make this check.

To run on GitHub, set the repository variables `PRODUCTION_FRONTEND_URL`,
`PRODUCTION_API_URL`, and `PRODUCTION_SUPABASE_URL` to the operator-approved
origins. Manually run **A Perm Release Gate** if the deployment reports an
immutable Vercel URL rather than the stable app origin. The automatic smoke
matches a successful deployment to the configured app origin; the event URL
does not become a request target.

For uptime, use only an operator-approved monitor. Configure reads of
`GET /` on the frontend (HTTP 200, A Perm HTML) and `GET /api/health`
on the Worker (HTTP 200, JSON `ok: true` and `service: aperm-multiplayer`).
A monitor that runs commands can use health-only mode instead. Alert after
two consecutive failures rather than one transient error, and add a separate
certificate-expiry alert at seven days where supported. Record the approved
alert destination, who acknowledges alerts, the backup responder/rollback
owner, the check interval, and where results are reviewed. Deliver a monitor
test alert only after approval and record that the operator received it.
No alert destination or monitor is configured by this repository.

Before inviting users, open the deployed page on desktop and phone. Verify
the guest timer, solve persistence, offline reload, navigation to the Learn
placeholder at /#/learn, the closed page on direct and legacy lesson links,
and accurate Privacy and Contact pages. For signed-in checks use
disposable accounts on the approved environment, never a real user's data:

1. Create and verify each test account, sign in, and check recovery delivery.
2. Record a solve, confirm expected sync, and check the Social visibility
   setting on both a mutual-follower profile and a guest view.
3. In separate browser profiles or networks, follow both ways, challenge from
   Social, accept from the bell, receive the same scramble, complete one
   round each, and verify both see consistent results. Repeat via a guest
   room link, then refresh one player and check reconnect.
4. Remove test accounts through the app on staging and confirm the deletion
   path. Record tested browser, URLs, commit and any outstanding failures.

Checking a local Worker, building the frontend, and running Chromium tests do
not verify hosted SMTP, secrets, edge protection, mobile Safari, or a real
match across two networks. Report these separately.

## 5. Operate and roll back

- Monitor frontend load and Worker health without adding tracking to the
  app. Keep access to production and its secrets limited to maintainers.
- For a reported highlight, use the Contact & Removal ID and the authenticated
  operator moderation route. Never put the moderation bearer token in a
  screenshot, shell history, support message or issue.
- If a release breaks, roll back Vercel to the prior known-good deployment and
  Cloudflare to the compatible prior version. Correct database migrations
  forward; do not reset production or assume rolling back code restores data.
  Re-run the normal user-flow checks after rollback.

### Hosted operations sign-off

Use the [data inventory](DATA_INVENTORY.md) as the checklist of data paths to cover. Record an owner, date, environment, evidence and unresolved items for each gate. Do not treat a product default, UI cooldown or unchecked dashboard as verified.

- **Backup and restore.** Identify which hosted projects, stores and file buckets
  are covered, by what backup mechanism, and their configured retention. Agree on
  maximum tolerable data loss and recovery time. Restore a dated backup or an
  equivalent synthetic rehearsal to an isolated recovery target, not over the
  live database. Verify schema/migrations, representative solves and sessions,
  Auth/user linkage, RLS, private avatars and Social permissions, and treat
  Cloudflare Durable Objects as a separate recovery scope. Track elapsed time,
  gaps such as missing storage objects or provider logs, and the decision to
  accept or fix those gaps. A local scratch test verified a synthetic Postgres
  dump/restore for sessions and solves (including DNF and foreign key); it did
  not verify hosted backups, Auth/storage recovery or point-in-time recovery.
- **SMTP and rates.** Verify the sender/domain settings and external signup and
  recovery code delivery. Confirm hosted signup, resend, recovery and sign-in
  quotas and controls in Supabase and the SMTP provider. Confirm production edge
  controls for room create/join, WebSocket upgrades, public posting and
  moderation. Application Race throttles are per Worker instance, not a global
  cost cap, and account UI cooldowns are not server authorization or throttling.
- **Spend and uptime.** Confirm plan allowances and spending controls/alerts on
  Vercel, Cloudflare, Supabase and SMTP. Route threshold notifications to a
  monitored destination and verify who responds. Check trusted HTTPS/TLS for
  the app and API origins, connect the Worker over WSS, and set up checks for
  frontend uptime and Worker health; alert on persistent service errors, email
  delivery failures and certificate issues as supported by the providers.
  Verify at least one safe test alert reaches the operator and document the
  response/rollback owner. These steps describe required sign-off, not current
  hosted status.
