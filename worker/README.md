# A Perm Multiplayer Backend

Real-time 1v1 private cube battle backend powered by **Cloudflare Workers**, **SQLite-backed Durable Objects**, and the **WebSocket Hibernation API**.

## Architecture

- `src/index.ts` — Worker HTTP/WS router (`/api/health`, `POST /api/rooms`, `POST /api/rooms/:code/join`, `GET /api/rooms/:code/ws`), CORS, origin validation, and IP rate limiting.
- `src/RoomDurableObject.ts` — Authoritative per-room SQLite Durable Object (`this.ctx.storage.sql`) with WebSocket Hibernation (`acceptWebSocket`, `webSocketMessage`, `webSocketClose`, `webSocketError`, `alarm`).
- `src/roomEngine.ts` — Pure authoritative room state machine (`lobby -> preparing -> countdown -> solving -> awaiting_results -> round_complete -> match_complete -> closed`) enforcing 2-player capacity, host-only controls, hidden live opponent times, Best-of-Five +2/DNF/tie scoring, rematch consensus, and disconnect forfeit grace.
- `src/scrambles.ts` — Cryptographically random (`crypto.getRandomValues`) server-side scrambles for all 11 WCA events.
- `src/localDevServer.ts` — Zero-dependency Node 24 HTTP + RFC 6455 WebSocket server running the exact same `RoomEngine` & protocol on `127.0.0.1:6003` for local development and two-client browser testing.

## Local Development

Start the local multiplayer server alongside the Vite app:

```bash
npm run dev:multiplayer
```

When running the Vite frontend on `localhost` / `127.0.0.1` (ports `6001`, `6002`, `5173`, `4173`), `resolveMultiplayerBaseUrl()` automatically targets `http://<hostname>:6003` unless `VITE_MULTIPLAYER_URL` is explicitly set.

## Cloudflare Workers Deployment

1. Install Wrangler in `worker/` (or globally):
   ```bash
   cd worker
   npm install -D wrangler
   ```
2. Update `ALLOWED_ORIGINS` in `worker/wrangler.toml` to include your production frontend origin(s), e.g. `"https://aperm.example.com"`.
3. Deploy the Worker & SQLite Durable Object migration:
   ```bash
   npx wrangler deploy
   ```
4. Build the frontend with the deployed Worker URL:
   ```bash
   VITE_MULTIPLAYER_URL=https://aperm-multiplayer.<your-subdomain>.workers.dev npm run build
   ```
