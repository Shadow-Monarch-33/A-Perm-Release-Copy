# A Perm — Public Beta Deployment Runbook

> **Launch Status:** Code-side hardening is implemented, while **production launch remains gated** on finalizing operator/legal contacts, domain DNS, Cloudflare Worker secrets, WAF rate limiting, and CSP / `ALLOWED_ORIGINS` exact-origin alignment.
> Run `npm run check:release:prod` to verify all automated launch blockers are resolved before promoting to production.

---

## 1. Target Topology

- **Frontend (Static SPA + PWA):** Vercel -> target domain `https://aperm.app`
- **Backend API & WebSockets (Cloudflare Worker + Durable Objects):** separate API subdomain -> target domain `https://api.aperm.app`
- **Local / Unconfigured Safety:**
  - `VITE_MULTIPLAYER_URL` is intentionally **not hardcoded** into `vercel.json` or `wrangler.toml` until both domains exist.
  - `worker/src/index.ts` fails closed when `ENVIRONMENT === "production"` if no exact non-local `https://` origin exists in `ALLOWED_ORIGINS`.
  - Never use wildcard `*` in `Content-Security-Policy` or `ALLOWED_ORIGINS`.

---

## 2. Pre-Launch Owner & Legal Review Items

### A. Finalize Legal & Contact Environment Variables (Blocker)
Set non-placeholder production values in **Vercel Project Environment Variables** (Production & Preview if desired) and verify `/#/legal/contact` shows zero pending-configuration notices:
- `VITE_LEGAL_OPERATOR_NAME`: Legal entity or maintainer name responsible for the beta.
- `VITE_LEGAL_PRIVACY_EMAIL`: Dedicated mailbox for privacy / data deletion / minor-content requests (planned: `privacy@aperm.app`).
- `VITE_LEGAL_ABUSE_EMAIL`: Dedicated mailbox for Community highlight removal & abuse reports (planned: `abuse@aperm.app`).
- `VITE_LEGAL_EFFECTIVE_DATE`: ISO launch date (e.g. `2026-12-01`).

### B. Qualified Legal Review Prior to Commercial Launch
A Perm ships a transparent **Public Beta Draft** governed by the laws of **India** (`src/legal/LegalPage.tsx`). Before any non-beta / commercial release, obtain qualified legal review for:
1. Liability limitation and indemnity wording applicable to consumer software.
2. Minor-user applicability (including India Digital Personal Data Protection Act, Section 9, despite zero accounts, zero DOB collection, zero ads/tracking, and pseudonymous handles).
3. Finalized court/city venue clause and formal privacy/grievance officer disclosures.

---

## 3. Infrastructure Configuration Checklist

### Step 1 — DNS & Subdomains
1. Point `aperm.app` (and `www.aperm.app` redirect) to Vercel.
2. Add Cloudflare DNS custom domain / Worker route for `api.aperm.app` targeting the `aperm-multiplayer` Worker.

### Step 2 — Configure Vercel Build Environment & Exact CSP
In **Vercel**:
1. Set Environment Variables:
   - `VITE_MULTIPLAYER_URL=https://api.aperm.app`
   - `VITE_LEGAL_OPERATOR_NAME=...`
   - `VITE_LEGAL_PRIVACY_EMAIL=...`
   - `VITE_LEGAL_ABUSE_EMAIL=...`
   - `VITE_LEGAL_EFFECTIVE_DATE=...`
2. Update `vercel.json` `Content-Security-Policy` `connect-src` from:
   `connect-src 'self'`
   to the exact origins only (no wildcards), covering both the Worker (HTTPS + WSS) and your hosted Supabase project (HTTPS):
   `connect-src 'self' https://api.aperm.app wss://api.aperm.app https://<project-ref>.supabase.co`
   (Also keep `public/_headers` synchronized if used as a fallback.)

### Step 3 — Configure Cloudflare Worker (`worker/wrangler.toml`) & Secrets
In `worker/wrangler.toml`, uncomment and configure `[env.production.vars]` **and** explicit `[[env.production.durable_objects.bindings]]` (Durable Object bindings do **not** inherit into Wrangler named environments):
```toml
[env.production.vars]
ENVIRONMENT = "production"
APP_VERSION = "0.4.0"
ALLOWED_ORIGINS = "https://aperm.app"

[[env.production.durable_objects.bindings]]
name = "ROOMS"
class_name = "RoomDurableObject"

[[env.production.durable_objects.bindings]]
name = "COMMUNITY"
class_name = "CommunityDurableObject"
```
Set the fail-closed moderation secret (`>= 16` random characters):
```bash
npx wrangler secret put ADMIN_MODERATION_TOKEN --env production
```
Never store `ADMIN_MODERATION_TOKEN` in git, `.env.example`, or `wrangler.toml`.

### Step 3b — Hosted Supabase Project Prerequisites (Accounts & Sync)
Before enabling accounts in production:
1. Create a hosted Supabase project and apply `supabase/migrations/` (tables, RLS policies, and `delete-account` Edge Function).
2. Configure custom SMTP (avoid Supabase built-in rate limits) and update confirmation + password-recovery OTP email templates to display `{{ .Token }}`.
3. Set the Auth Site URL and exact application redirect allowlist to the deployed A Perm origin (including its root path). Register the hosted Supabase callback (`https://<project-ref>.supabase.co/auth/v1/callback`) with each provider. Use OAuth clients separate from local development. Store provider secrets in Supabase Auth, never in Vite/Vercel frontend environment variables. Enable the relevant `VITE_SUPABASE_OAUTH_GOOGLE` / `VITE_SUPABASE_OAUTH_GITHUB` flag only once its provider is configured.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel and add the exact `https://<project-ref>.supabase.co` origin to `vercel.json` `connect-src`.

#### Hosted Social and Friend Battle

Apply the private Social bootstrap migration before serving the new frontend. Opening Social for an account with a username creates a private, non-searchable profile; the search toggle remains opt-in in Social → Privacy.

Friend Battle notifications are disabled by default. To enable them on an environment that already has working rooms and hosted authentication:

1. Deploy the `social-battle` Edge Function with `--no-verify-jwt`. The function itself verifies the user's Supabase access token against Auth and checks the friendship and blocks on the server before creating or joining a room.
2. On that Supabase project only, set `APERM_SOCIAL_BATTLE_ORIGIN` to the exact HTTPS app origin and `APERM_SOCIAL_BATTLE_WORKER_URL` to the exact HTTPS Race Worker origin, both without a path or trailing slash. Keep the isolated local test flag off.
3. Rebuild the frontend with `VITE_SOCIAL_BATTLE_ENABLED=true` only after the function is ready. Verify two signed-in friends can send and accept an invite from the top-bar bell, and that signed-out users and nonfriends cannot send or accept one.

If the Race host rejects requests from Supabase egress, enable the signed browser room handoff. Provision the same new random server-only key as `SOCIAL_ROOM_PROOF_KEY` on the Worker and `APERM_SOCIAL_ROOM_PROOF_KEY` on Supabase, then build with `VITE_SOCIAL_ROOM_PROOF=true`. No key goes in Vite or git. The signed receipt binds the room to the sender and recipient for two minutes; Supabase still authenticates the caller and checks the underlying friendship. Verify that a tampered receipt is rejected and the intended invitee joins the same room.


#### Local Google and GitHub sign-in

- Use `http://127.0.0.1:6152/` (or the older `http://127.0.0.1:6122/`) for the app preview. The app returns to `/?aperm_auth_callback=1`; this app return URL is separate from the provider callback `http://127.0.0.1:55421/auth/v1/callback` registered in Google or GitHub. Do not mix `localhost` with `127.0.0.1` for the app origin. Changes to `auth.additional_redirect_urls` take effect after a local Supabase stop/start using the updated configuration; do not reset the database.
- If email/password works but username/password reports the sign-in service is unavailable, confirm the running Edge runtime serves `username-password`. A runtime mounted to an older checkout may only serve `delete-account`. From the current checkout, `supabase functions serve` refreshes the local Edge runner without resetting the database.
- Register Google as a Web application in a test project and GitHub as an OAuth App without Device Flow. No repository or Google API access is required.
- In the ignored root `.env`, set `APERM_GOOGLE_CLIENT_ID`, `APERM_GOOGLE_CLIENT_SECRET`, `APERM_GITHUB_CLIENT_ID`, and `APERM_GITHUB_CLIENT_SECRET` for the providers you want to enable. Never use a `VITE_` prefix for secrets.
- Enable the corresponding provider in `supabase/config.toml` locally, restart local Supabase (stop/start, **not** db reset), and add `VITE_SUPABASE_OAUTH_GOOGLE=true` and/or `VITE_SUPABASE_OAUTH_GITHUB=true` to the preview environment. Restart Vite. Do not commit flips to the local provider defaults.
- On the local preview, try both providers separately: confirm consent, land back in A Perm signed in, refresh and verify the session, sign out, then retry and cancel consent to verify the recovery path.

### Step 4 — Cloudflare-Native Edge Rate Limiting (Required Before Public Beta)
A Perm intentionally **does not store hashed IPs or quota tables inside Community SQLite**, relying instead on ephemeral Worker RAM bounds plus Cloudflare-native WAF Rate Limiting rules at the edge:
Configure WAF Rate Limiting rules in the Cloudflare Dashboard for `api.aperm.app`:
- **`POST /api/community/solves`:** tight per-IP burst & daily cap (e.g., max `10 requests / 10 minutes` per IP).
- **`POST /api/rooms` & `/join` & WebSocket upgrades (`/api/rooms/*/ws`):** e.g., max `25 requests / 1 minute` per IP.
- **`DELETE /api/admin/*`:** strict low burst + IP/ASN restrictions if operated from a known admin location.

---

## 4. Verification Before Go-Live

1. Run the strict production release config blocker locally with production env vars exported:
   ```bash
   VITE_MULTIPLAYER_URL="https://api.aperm.app" \
   VITE_LEGAL_OPERATOR_NAME="..." \
   VITE_LEGAL_PRIVACY_EMAIL="privacy@aperm.app" \
   VITE_LEGAL_ABUSE_EMAIL="abuse@aperm.app" \
   PROD_ALLOWED_ORIGINS="https://aperm.app" \
   npm run build && npm run check:release:prod
   ```
   Verify exit code `0`.

2. Deploy Worker to staging/production (`wrangler deploy --env production`) and Vercel frontend (`vercel --prod`).

3. Run the post-deploy smoke suite against the live deployment:
   ```bash
   FRONTEND_URL="https://aperm.app" \
   API_URL="https://api.aperm.app" \
   node scripts/post-deploy-smoke.mjs --strict-headers
   ```
   All 10 checks (headers, CSP without `*`, PWA manifest/SW, license/dataset provenance, `/api/health`, 404 on unknown room, room create/join + WS post-connect `{ type: "auth" }` + ping/pong + leave, stripped internal Community fields, invalid scramble/handle `400`, untrusted Origin `403`, unauthenticated admin DELETE `401`) must pass.

---

## 5. Operations, Monitoring & Moderation

### Privacy-Preserving Uptime & Telemetry
- Configure external uptime monitoring (without cookies or user tracking) against `GET https://api.aperm.app/api/health` (`200 { ok: true, version }`) and `GET https://aperm.app/`.
- Monitor **Cloudflare Workers Analytics** and **Durable Object SQLite storage/CPU aggregate metrics** (no client IP logging in app code).

### Moderating / Deleting a Reported Highlight
When a user reports a highlight via `/#/legal/contact?report=<id>` (abuse, privacy, minor-removal request, or lost browser deletion token):
1. Locate the `<id>` from the report template or `GET https://api.aperm.app/api/community/solves`.
2. Execute authenticated operator deletion:
   ```bash
   curl -i -X DELETE "https://api.aperm.app/api/admin/community/solves/<id>" \
     -H "Authorization: Bearer ${ADMIN_MODERATION_TOKEN}"
   ```
3. Expect `HTTP/2 200 {"ok":true,"id":"<id>"}` (`404` if already pruned/expired).

### Rollback Procedure
- **Frontend:** Promote the previous known-good Vercel deployment immediately in Vercel Dashboard -> Deployments -> Instant Rollback.
- **Backend Worker:** Run `npx wrangler rollback --env production` in `worker/` (check Durable Object migration tags in `worker/wrangler.toml` before any schema changes).
