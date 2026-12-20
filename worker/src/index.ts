import { resolveCommunityIdentity } from "./communityIdentity";
import { readBoundedRequestText } from "./requestBody";
import type { WorkerEnv } from "./cfTypes";
import { RoomDurableObject } from "./RoomDurableObject";
import { CommunityDurableObject } from "./CommunityDurableObject";
import { timingSafeEqualStr } from "./crypto";
import { generateRoomCode, isValidRoomCode } from "./protocol";

export { RoomDurableObject, CommunityDurableObject };

const ipRateMap = new Map<string, { resetAt: number; count: number }>();
const RATE_MAP_PRUNE_THRESHOLD = 2000;
const RATE_MAP_MAX_SIZE = 4000;

function checkIpRateLimit(ip: string, limit = 30): boolean {
  const now = Date.now();
  if (ipRateMap.size > RATE_MAP_PRUNE_THRESHOLD) {
    for (const [key, val] of ipRateMap) {
      if (now > val.resetAt) ipRateMap.delete(key);
    }
    while (ipRateMap.size >= RATE_MAP_MAX_SIZE) {
      const oldestKey = ipRateMap.keys().next().value;
      if (!oldestKey) break;
      ipRateMap.delete(oldestKey);
    }
  }
  const entry = ipRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRateMap.set(ip, { resetAt: now + 60_000, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function allowedOrigin(origin: string | null, env: WorkerEnv): string | null {
  if (!origin || origin.includes("*")) return null;
  const list = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.includes("*"));

  if (env.ENVIRONMENT === "production") {
    const prodOrigins = list.filter((s) => {
      try {
        const u = new URL(s);
        return (
          u.protocol === "https:" &&
          u.hostname !== "localhost" &&
          u.hostname !== "127.0.0.1"
        );
      } catch {
        return false;
      }
    });
    return prodOrigins.includes(origin) ? origin : null;
  }

  return list.includes(origin) ? origin : null;
}

function withCors(
  response: Response,
  origin: string | null,
  env: WorkerEnv,
): Response {
  const allowed = allowedOrigin(origin, env);
  if (!allowed) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", allowed);
  headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Delete-Token");
  headers.set("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const inviteUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function withSocialRoomProof(response: Response, input: Record<string, unknown>, code: string, secret?: string) {
  const actor = input.socialActor;
  const recipient = input.socialRecipient;
  if (!secret || !response.ok || typeof actor !== "string" || typeof recipient !== "string" ||
      !inviteUuid.test(actor) || !inviteUuid.test(recipient) || actor === recipient) return response;
  const expires = Math.floor(Date.now() / 1000) + 120;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const data = encoder.encode([actor.toLowerCase(), recipient.toLowerCase(), code, expires].join(":"));
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
  const signature = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return Response.json({ ...await response.json() as object, socialProof: expires + "." + signature }, {
    status: response.status, headers: { "Cache-Control": "no-store" },
  });
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      return withCors(new Response(null, { status: 204 }), origin, env);
    }

    if (origin && !allowedOrigin(origin, env)) {
      return Response.json(
        { error: "FORBIDDEN_ORIGIN", message: "Origin not allowed." },
        { status: 403 },
      );
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      return withCors(
        Response.json({
          ok: true,
          service: "aperm-multiplayer",
          version: env.APP_VERSION ?? "dev",
        }),
        origin,
        env,
      );
    }

    const clientIp =
      request.headers.get("CF-Connecting-IP") ??
      request.headers.get("X-Forwarded-For") ??
      "local";

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      if (!checkIpRateLimit(clientIp, 25)) {
        return withCors(
          Response.json(
            { error: "RATE_LIMITED", message: "Too many room requests." },
            { status: 429 },
          ),
          origin,
          env,
        );
      }
      const rawBody = await readBoundedRequestText(request, 2048);
      if (rawBody === null) {
        return withCors(
          Response.json(
            { error: "PAYLOAD_TOO_LARGE", message: "Request body too large." },
            { status: 413 },
          ),
          origin,
          env,
        );
      }
      let parsed: Record<string, unknown> = {};
      try {
        const input: unknown = rawBody ? JSON.parse(rawBody) : {};
        if (!input || typeof input !== "object" || Array.isArray(input)) {
          throw new TypeError("Expected a JSON object.");
        }
        parsed = input as Record<string, unknown>;
      } catch {
        return withCors(
          Response.json(
            { error: "INVALID_JSON", message: "Invalid JSON body." },
            { status: 400 },
          ),
          origin,
          env,
        );
      }

      for (let attempt = 0; attempt < 3; attempt++) {
        const roomCode = generateRoomCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(roomCode));
        const res = await stub.fetch("https://room.internal/internal/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomCode,
            nickname: parsed.nickname,
            eventId: parsed.eventId,
          }),
        });
        if (res.status !== 409) {
          return withCors(await withSocialRoomProof(res, parsed, roomCode, env.SOCIAL_ROOM_PROOF_KEY), origin, env);
        }
      }
      return withCors(
        Response.json(
          { error: "ROOM_ALLOCATION_FAILED", message: "Could not allocate room code." },
          { status: 503 },
        ),
        origin,
        env,
      );
    }

    const proofMatch = /^\/api\/rooms\/([A-Z0-9]{6})\/invite-proof$/i.exec(url.pathname);
    if (proofMatch && request.method === "POST") {
      const code = proofMatch[1].toUpperCase();
      const secret = env.SOCIAL_ROOM_PROOF_KEY;
      const respond = (status: number, error: string, message: string) =>
        withCors(Response.json({ error, message }, { status, headers: { "Cache-Control": "no-store" } }), origin, env);
      if (!isValidRoomCode(code)) return respond(400, "INVALID_ROOM_CODE", "Invalid room code.");
      if (!secret) return respond(503, "INVITE_UNAVAILABLE", "Friend invitations are unavailable.");
      if (!checkIpRateLimit(`room-invite:${clientIp}`, 12)) return respond(429, "RATE_LIMITED", "Too many invite requests.");
      const raw = await readBoundedRequestText(request, 1024);
      if (raw === null) return respond(413, "PAYLOAD_TOO_LARGE", "Request body too large.");
      let input: Record<string, unknown>;
      try {
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError();
        input = value as Record<string, unknown>;
      } catch {
        return respond(400, "INVALID_REQUEST", "Invalid invite request.");
      }
      const { participantToken, socialActor, socialRecipient } = input;
      if (typeof participantToken !== "string" || !participantToken || participantToken.length > 128 ||
          typeof socialActor !== "string" || !inviteUuid.test(socialActor) ||
          typeof socialRecipient !== "string" || !inviteUuid.test(socialRecipient) ||
          socialActor.toLowerCase() === socialRecipient.toLowerCase()) {
        return respond(400, "INVALID_REQUEST", "Invalid invite request.");
      }
      const room = env.ROOMS.get(env.ROOMS.idFromName(code));
      const authorization = await room.fetch("https://room.internal/internal/invite-proof", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantToken }),
      });
      return withCors(await withSocialRoomProof(authorization, input, code, secret), origin, env);
    }

    const joinMatch = /^\/api\/rooms\/([A-Z0-9]+)\/join$/i.exec(url.pathname);
    if (joinMatch && request.method === "POST") {
      if (!checkIpRateLimit(clientIp, 40)) {
        return withCors(
          Response.json(
            { error: "RATE_LIMITED", message: "Too many join requests." },
            { status: 429 },
          ),
          origin,
          env,
        );
      }
      const code = joinMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) {
        return withCors(
          Response.json(
            { error: "INVALID_ROOM_CODE", message: "Invalid room code." },
            { status: 400 },
          ),
          origin,
          env,
        );
      }
      const body = await readBoundedRequestText(request, 2048);
      if (body === null) {
        return withCors(
          Response.json(
            { error: "PAYLOAD_TOO_LARGE", message: "Request body too large." },
            { status: 413 },
          ),
          origin,
          env,
        );
      }
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      const res = await stub.fetch("https://room.internal/internal/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      return withCors(res, origin, env);
    }

    if (url.pathname === "/api/community/solves" && request.method === "GET") {
      if (!checkIpRateLimit(`c-get:${clientIp}`, 60)) {
        return withCors(
          Response.json({ error: "RATE_LIMITED", message: "Too many requests." }, { status: 429 }),
          origin,
          env,
        );
      }
      const stub = env.COMMUNITY.get(env.COMMUNITY.idFromName("global-v1"));
      const target = new URL("https://community.internal/internal/solves");
      target.search = url.search;
      const res = await stub.fetch(target.toString(), { method: "GET" });
      return withCors(res, origin, env);
    }

    if (url.pathname === "/api/community/solves" && request.method === "POST") {
      if (!checkIpRateLimit(`c-post:${clientIp}`, 15)) {
        return withCors(
          Response.json({ error: "RATE_LIMITED", message: "Too many public solve submissions." }, { status: 429 }),
          origin,
          env,
        );
      }
      const rawBody = await readBoundedRequestText(request, 4096);
      if (rawBody === null) {
        return withCors(
          Response.json({ error: "PAYLOAD_TOO_LARGE", message: "Request body too large." }, { status: 413 }),
          origin,
          env,
        );
      }
      let body: unknown;
      try { body = JSON.parse(rawBody); } catch { body = null; }
      const identity = await resolveCommunityIdentity(body, request.headers.get("Authorization"), {
        url: env.COMMUNITY_AUTH_URL,
        publishableKey: env.COMMUNITY_AUTH_PUBLISHABLE_KEY,
      });
      if (!identity.ok) {
        return withCors(Response.json({ error: "COMMUNITY_IDENTITY", message: identity.message }, { status: identity.status }), origin, env);
      }
      const stub = env.COMMUNITY.get(env.COMMUNITY.idFromName("global-v1"));
      const headers = new Headers({ "Content-Type": "application/json" });
      if (identity.username) headers.set("X-Aperm-Verified-Username", identity.username);
      const res = await stub.fetch("https://community.internal/internal/solves", {
        method: "POST",
        headers,
        body: rawBody,
      });
      return withCors(res, origin, env);
    }

    const communityDelMatch = /^\/api\/community\/solves\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
    if (communityDelMatch && request.method === "DELETE") {
      if (!checkIpRateLimit(`c-del:${clientIp}`, 30)) {
        return withCors(
          Response.json({ error: "RATE_LIMITED", message: "Too many delete requests." }, { status: 429 }),
          origin,
          env,
        );
      }
      const stub = env.COMMUNITY.get(env.COMMUNITY.idFromName("global-v1"));
      const headers = new Headers();
      const auth = request.headers.get("Authorization");
      const token = request.headers.get("X-Delete-Token");
      if (auth) headers.set("Authorization", auth);
      if (token) headers.set("X-Delete-Token", token);
      const res = await stub.fetch(`https://community.internal/internal/solves/${communityDelMatch[1]}`, {
        method: "DELETE",
        headers,
      });
      return withCors(res, origin, env);
    }

    const adminDelMatch = /^\/api\/admin\/community\/solves\/([a-zA-Z0-9-]+)$/.exec(
      url.pathname,
    );
    if (adminDelMatch && request.method === "DELETE") {
      if (!checkIpRateLimit(`admin-del:${clientIp}`, 20)) {
        return withCors(
          Response.json(
            { error: "RATE_LIMITED", message: "Too many moderation requests." },
            { status: 429 },
          ),
          origin,
          env,
        );
      }
      const adminSecret = env.ADMIN_MODERATION_TOKEN?.trim() ?? "";
      if (adminSecret.length < 16) {
        return withCors(
          Response.json(
            {
              error: "ADMIN_UNCONFIGURED",
              message: "Moderation endpoint is not configured.",
            },
            { status: 503 },
          ),
          origin,
          env,
        );
      }
      const authHeader = request.headers.get("Authorization") ?? "";
      const bearer = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
      if (!bearer) {
        return withCors(
          Response.json(
            { error: "UNAUTHORIZED", message: "Moderation token required." },
            { status: 401 },
          ),
          origin,
          env,
        );
      }
      if (!timingSafeEqualStr(bearer, adminSecret)) {
        return withCors(
          Response.json(
            { error: "FORBIDDEN", message: "Invalid moderation token." },
            { status: 403 },
          ),
          origin,
          env,
        );
      }
      const stub = env.COMMUNITY.get(env.COMMUNITY.idFromName("global-v1"));
      const res = await stub.fetch(
        `https://community.internal/internal/admin/solves/${adminDelMatch[1]}`,
        {
          method: "DELETE",
          headers: { "X-Admin-Verified": "1" },
        },
      );
      return withCors(res, origin, env);
    }

    const wsMatch = /^\/api\/rooms\/([A-Z0-9]+)\/ws$/i.exec(url.pathname);
    if (wsMatch && request.headers.get("Upgrade") === "websocket") {
      if (!checkIpRateLimit(`ws:${clientIp}`, 25)) {
        return new Response("Too many WebSocket connections", { status: 429 });
      }
      const code = wsMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) {
        return new Response("Invalid room code", { status: 400 });
      }
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(request);
    }

    return withCors(new Response("Not found", { status: 404 }), origin, env);
  },
};
