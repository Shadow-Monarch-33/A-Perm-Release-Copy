import type { WorkerEnv } from "./cfTypes";
import { RoomDurableObject } from "./RoomDurableObject";
import { generateRoomCode, isValidRoomCode } from "./protocol";

export { RoomDurableObject };

const ipRateMap = new Map<string, { resetAt: number; count: number }>();

function checkIpRateLimit(ip: string, limit = 30): boolean {
  const now = Date.now();
  const entry = ipRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRateMap.set(ip, { resetAt: now + 60_000, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

function allowedOrigin(origin: string | null, env: WorkerEnv): string | null {
  if (!origin) return null;
  const list = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes("*")) return origin;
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
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  headers.set("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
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
        Response.json({ ok: true, service: "aperm-multiplayer" }),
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
      const rawBody = await request.text();
      if (rawBody.length > 2048) {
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
        parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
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
          return withCors(res, origin, env);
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
      const body = await request.text();
      if (body.length > 2048) {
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

    const wsMatch = /^\/api\/rooms\/([A-Z0-9]+)\/ws$/i.exec(url.pathname);
    if (wsMatch && request.headers.get("Upgrade") === "websocket") {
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
