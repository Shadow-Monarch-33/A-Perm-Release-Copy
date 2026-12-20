import { resolveCommunityIdentity } from "./communityIdentity";
import http from "node:http";
import crypto from "node:crypto";
import type { Duplex } from "node:stream";
import {
  MAX_PAYLOAD_BYTES,
  generateRoomCode,
  isValidRoomCode,
  type ServerMessage,
} from "./protocol";
import { RoomEngine, parseClientMessage } from "./roomEngine";
import { validatePublicSolveInput, type PublicSolveRecord } from "./CommunityDurableObject";
import { sha256Hex, timingSafeEqualStr } from "./crypto";

interface ClientSocket {
  socket: Duplex;
  participantId: string | null;
  roomCode: string;
  msgWindow: { resetAt: number; count: number };
}

export function startLocalMultiplayerServer(
  port = Number(process.env.MP_PORT ?? process.env.PORT ?? 6003),
) {
  const rooms = new Map<string, RoomEngine>();
  const communitySolves: (PublicSolveRecord & {
    clientDedupHash?: string;
    deleteTokenHash: string;
  })[] = [];
  const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
  function pruneCommunitySolves(now = Date.now()) {
    const cutoff = now - RETENTION_MS;
    for (let i = communitySolves.length - 1; i >= 0; i--) {
      if (communitySolves[i].publishedAt < cutoff) {
        communitySolves.splice(i, 1);
      }
    }
  }
  const socketsByRoom = new Map<string, Set<ClientSocket>>();
  const countdownTimers = new Map<string, NodeJS.Timeout>();
  const ipRates = new Map<string, { resetAt: number; count: number }>();

  function checkIp(ip: string, limit = 120): boolean {
    const now = Date.now();
    if (ipRates.size > 1000) {
      for (const [k, v] of ipRates) {
        if (now > v.resetAt) ipRates.delete(k);
      }
    }
    const cur = ipRates.get(ip);
    if (!cur || now > cur.resetAt) {
      ipRates.set(ip, { resetAt: now + 60_000, count: 1 });
      return true;
    }
    cur.count += 1;
    return cur.count <= limit;
  }

  function encodeFrame(payload: string, opcode = 0x1): Buffer {
    const data = Buffer.from(payload, "utf8");
    const len = data.length;
    if (len < 126) {
      return Buffer.concat([Buffer.from([0x80 | opcode, len]), data]);
    }
    if (len < 65536) {
      const hdr = Buffer.alloc(4);
      hdr[0] = 0x80 | opcode;
      hdr[1] = 126;
      hdr.writeUInt16BE(len, 2);
      return Buffer.concat([hdr, data]);
    }
    const hdr = Buffer.alloc(10);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 127;
    hdr.writeBigUInt64BE(BigInt(len), 2);
    return Buffer.concat([hdr, data]);
  }

  function sendWs(socket: Duplex, msg: ServerMessage) {
    if (!socket.destroyed) {
      socket.write(encodeFrame(JSON.stringify(msg)));
    }
  }

  function broadcastRoom(roomCode: string, engine: RoomEngine, now = Date.now()) {
    const set = socketsByRoom.get(roomCode);
    if (!set) return;
    const frame = encodeFrame(
      JSON.stringify({ type: "state_sync", state: engine.toPublicState(now) } satisfies ServerMessage),
    );
    for (const client of set) {
      if (client.participantId && !client.socket.destroyed) {
        client.socket.write(frame);
      }
    }
  }

  function scheduleRoomTimers(roomCode: string, engine: RoomEngine) {
    const prev = countdownTimers.get(roomCode);
    if (prev) {
      clearTimeout(prev);
      countdownTimers.delete(roomCode);
    }
    const r = engine.record;
    if (r.phase === "countdown" && r.countdownEndAt !== null) {
      const delay = Math.max(0, r.countdownEndAt - Date.now()) + 15;
      const timer = setTimeout(() => {
        countdownTimers.delete(roomCode);
        const now = Date.now();
        if (engine.advanceTimers(now)) {
          scheduleRoomTimers(roomCode, engine);
          broadcastRoom(roomCode, engine, now);
        }
      }, delay);
      countdownTimers.set(roomCode, timer);
    }
  }

  function isAllowedLocalOrigin(origin?: string): boolean {
    if (!origin) return true;
    const configured = (process.env.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.includes("*"));
    if (configured.includes(origin)) return true;
    try {
      const parsed = new URL(origin);
      return (
        parsed.protocol === "http:" &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
      );
    } catch {
      return false;
    }
  }

  function corsHeaders(origin?: string) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (origin && isAllowedLocalOrigin(origin)) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
      headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Delete-Token";
      headers["Vary"] = "Origin";
    }
    return headers;
  }

  async function readBody(req: http.IncomingMessage): Promise<string> {
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      total += (chunk as Buffer).length;
      if (total > 4096) throw new Error("PAYLOAD_TOO_LARGE");
      chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && !isAllowedLocalOrigin(origin)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "FORBIDDEN_ORIGIN",
          message: "Origin not allowed.",
        }),
      );
      return;
    }
    const headers = corsHeaders(origin);
    if (req.method === "OPTIONS") {
      res.writeHead(204, headers);
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const ip = req.socket.remoteAddress ?? "local";

    if (url.pathname === "/api/health" && req.method === "GET") {
      res.writeHead(200, headers);
      res.end(
        JSON.stringify({
          ok: true,
          service: "aperm-multiplayer-local",
          version: process.env.APP_VERSION ?? "dev",
        }),
      );
      return;
    }

    if (url.pathname === "/api/rooms" && req.method === "POST") {
      if (!checkIp(ip)) {
        res.writeHead(429, headers);
        res.end(JSON.stringify({ error: "RATE_LIMITED", message: "Too many requests." }));
        return;
      }
      try {
        const raw = await readBody(req);
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        let code = generateRoomCode();
        while (rooms.has(code)) code = generateRoomCode();
        const now = Date.now();
        const created = RoomEngine.create(code, body.nickname, body.eventId, now);
        if ("errorCode" in created) {
          res.writeHead(400, headers);
          res.end(JSON.stringify({ error: created.errorCode, message: created.errorMessage }));
          return;
        }
        rooms.set(code, created.engine);
        res.writeHead(201, headers);
        res.end(
          JSON.stringify({
            roomCode: code,
            participantId: created.hostId,
            participantToken: created.hostToken,
            state: created.engine.toPublicState(now),
          }),
        );
      } catch {
        res.writeHead(400, headers);
        res.end(JSON.stringify({ error: "INVALID_REQUEST", message: "Invalid JSON body." }));
      }
      return;
    }

    const joinMatch = /^\/api\/rooms\/([A-Z0-9]+)\/join$/i.exec(url.pathname);
    if (joinMatch && req.method === "POST") {
      if (!checkIp(ip)) {
        res.writeHead(429, headers);
        res.end(JSON.stringify({ error: "RATE_LIMITED", message: "Too many requests." }));
        return;
      }
      const code = joinMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) {
        res.writeHead(400, headers);
        res.end(JSON.stringify({ error: "INVALID_ROOM_CODE", message: "Invalid room code." }));
        return;
      }
      const engine = rooms.get(code);
      if (!engine) {
        res.writeHead(404, headers);
        res.end(JSON.stringify({ error: "ROOM_NOT_FOUND", message: "Room not found." }));
        return;
      }
      try {
        const raw = await readBody(req);
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        const now = Date.now();
        const joined = engine.join(
          body.nickname,
          typeof body.participantToken === "string" ? body.participantToken : undefined,
          now,
        );
        if ("errorCode" in joined) {
          const status =
            joined.errorCode === "ROOM_FULL"
              ? 409
              : joined.errorCode === "ROOM_CLOSED"
                ? 410
                : 400;
          res.writeHead(status, headers);
          res.end(JSON.stringify({ error: joined.errorCode, message: joined.errorMessage }));
          return;
        }
        broadcastRoom(code, engine, now);
        res.writeHead(200, headers);
        res.end(
          JSON.stringify({
            roomCode: code,
            participantId: joined.participantId,
            participantToken: joined.participantToken,
            reconnected: joined.reconnected,
            state: engine.toPublicState(now),
          }),
        );
      } catch {
        res.writeHead(400, headers);
        res.end(JSON.stringify({ error: "INVALID_REQUEST", message: "Invalid JSON body." }));
      }
      return;
    }

    if (url.pathname === "/api/community/solves" && req.method === "GET") {
      if (!checkIp(`c-get:${ip}`, 60)) {
        res.writeHead(429, headers);
        res.end(JSON.stringify({ error: "RATE_LIMITED", message: "Too many requests." }));
        return;
      }
      const event = url.searchParams.get("event");
      const highlight = url.searchParams.get("highlight") ?? "all";
      const rawLimit = Number(url.searchParams.get("limit") ?? 20);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(50, Math.max(1, Math.floor(rawLimit)))
        : 20;
      const beforeParam = url.searchParams.get("before");
      let beforeTime: number | null = null;
      let beforeId: string | null = null;
      if (beforeParam) {
        const sep = beforeParam.indexOf(":");
        if (sep > 0) {
          const t = Number(beforeParam.slice(0, sep));
          const id = beforeParam.slice(sep + 1);
          if (Number.isFinite(t) && id) {
            beforeTime = t;
            beforeId = id;
          }
        }
      }
      pruneCommunitySolves();
      const filtered = communitySolves.filter((s) => {
        if (s.effectiveMs === null || (s.inspectionPenalty as string) === "dnf" || (s.manualPenalty as string) === "dnf") {
          return false;
        }
        if (event && s.eventId !== event) return false;
        if (highlight === "pb" && s.highlightType !== "pb") return false;
        if (highlight === "fast" && !s.isFastSolve && s.highlightType !== "fast") return false;
        if (beforeTime !== null && beforeId !== null) {
          return s.publishedAt < beforeTime || (s.publishedAt === beforeTime && s.id < beforeId);
        }
        return true;
      });
      const slice = filtered.slice(0, limit);
      const hasMore = filtered.length > limit;
      const last = slice[slice.length - 1];
      const nextCursor = hasMore && last ? `${last.publishedAt}:${last.id}` : null;
      res.writeHead(200, headers);
      res.end(
        JSON.stringify({
          ok: true,
          solves: slice.map(({ deleteTokenHash: _dt, clientDedupHash: _cd, ...pub }) => pub),
          nextCursor,
        }),
      );
      return;
    }

    if (url.pathname === "/api/community/solves" && req.method === "POST") {
      if (!checkIp(`c-post:${ip}`, 15)) {
        res.writeHead(429, headers);
        res.end(JSON.stringify({ error: "RATE_LIMITED", message: "Too many public solve submissions." }));
        return;
      }
      try {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : null;
        const identity = await resolveCommunityIdentity(body, req.headers.authorization, {
          url: process.env.COMMUNITY_AUTH_URL,
          publishableKey: process.env.COMMUNITY_AUTH_PUBLISHABLE_KEY,
          local: true,
        });
        if (!identity.ok) {
          res.writeHead(identity.status, headers);
          res.end(JSON.stringify({ error: "COMMUNITY_IDENTITY", message: identity.message }));
          return;
        }
        const validated = validatePublicSolveInput(body, identity.username);
        if (!validated.ok) {
          res.writeHead(400, headers);
          res.end(JSON.stringify({ error: validated.error, message: validated.message }));
          return;
        }
        const { clientSolveId, ...solveData } = validated.data;
        const clientDedupHash = clientSolveId ? await sha256Hex(clientSolveId) : undefined;
        if (clientDedupHash) {
          const existing = communitySolves.find(
            (s) => s.clientDedupHash === clientDedupHash,
          );
          if (existing) {
            const { deleteTokenHash: _dt, clientDedupHash: _cd, ...pub } = existing;
            res.writeHead(200, headers);
            res.end(JSON.stringify({ ok: true, solve: pub, deduplicated: true }));
            return;
          }
        }
        pruneCommunitySolves();
        const id = crypto.randomUUID();
        const deleteToken = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
        const deleteTokenHash = await sha256Hex(deleteToken);
        const publishedAt = Date.now();
        const record: PublicSolveRecord & {
          clientDedupHash?: string;
          deleteTokenHash: string;
        } = {
          id,
          ...solveData,
          publishedAt,
          ...(clientDedupHash ? { clientDedupHash } : {}),
          deleteTokenHash,
        };
        communitySolves.unshift(record);
        if (communitySolves.length > 500) communitySolves.length = 500;
        const { deleteTokenHash: _dt, clientDedupHash: _cd, ...pub } = record;
        res.writeHead(201, headers);
        res.end(JSON.stringify({ ok: true, solve: pub, deleteToken }));
      } catch (err) {
        const status = err instanceof Error && err.message === "PAYLOAD_TOO_LARGE" ? 413 : 400;
        res.writeHead(status, headers);
        res.end(JSON.stringify({ error: "INVALID_REQUEST", message: "Invalid solve submission." }));
      }
      return;
    }

    const communityDelMatch = /^\/api\/community\/solves\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
    if (communityDelMatch && req.method === "DELETE") {
      if (!checkIp(`c-del:${ip}`, 30)) {
        res.writeHead(429, headers);
        res.end(JSON.stringify({ error: "RATE_LIMITED", message: "Too many delete requests." }));
        return;
      }
      const id = communityDelMatch[1];
      const authHeader = req.headers.authorization ?? "";
      const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      const xToken = typeof req.headers["x-delete-token"] === "string" ? req.headers["x-delete-token"].trim() : "";
      const token = bearer || xToken;
      if (!token) {
        res.writeHead(401, headers);
        res.end(JSON.stringify({ error: "UNAUTHORIZED", message: "Delete token required." }));
        return;
      }
      const idx = communitySolves.findIndex((s) => s.id === id);
      if (idx === -1) {
        res.writeHead(404, headers);
        res.end(JSON.stringify({ error: "NOT_FOUND", message: "Solve not found." }));
        return;
      }
      const tokenHash = await sha256Hex(token);
      if (!timingSafeEqualStr(communitySolves[idx].deleteTokenHash, tokenHash)) {
        res.writeHead(403, headers);
        res.end(JSON.stringify({ error: "FORBIDDEN", message: "Invalid delete token." }));
        return;
      }
      communitySolves.splice(idx, 1);
      res.writeHead(200, headers);
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    const adminDelMatch = /^\/api\/admin\/community\/solves\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
    if (adminDelMatch && req.method === "DELETE") {
      const adminSecret = (process.env.ADMIN_MODERATION_TOKEN ?? "").trim();
      if (adminSecret.length < 16) {
        res.writeHead(503, headers);
        res.end(JSON.stringify({ error: "ADMIN_UNCONFIGURED", message: "Moderation endpoint is not configured." }));
        return;
      }
      const authHeader = req.headers.authorization ?? "";
      const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!bearer) {
        res.writeHead(401, headers);
        res.end(JSON.stringify({ error: "UNAUTHORIZED", message: "Moderation token required." }));
        return;
      }
      if (!timingSafeEqualStr(bearer, adminSecret)) {
        res.writeHead(403, headers);
        res.end(JSON.stringify({ error: "FORBIDDEN", message: "Invalid moderation token." }));
        return;
      }
      const idx = communitySolves.findIndex((s) => s.id === adminDelMatch[1]);
      if (idx === -1) {
        res.writeHead(404, headers);
        res.end(JSON.stringify({ error: "NOT_FOUND", message: "Solve not found." }));
        return;
      }
      communitySolves.splice(idx, 1);
      res.writeHead(200, headers);
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404, headers);
    res.end(JSON.stringify({ error: "NOT_FOUND", message: "Not found" }));
  });

  server.on("upgrade", (req, socket) => {
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : undefined;
    if (origin && !isAllowedLocalOrigin(origin)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }
    const ip = req.socket.remoteAddress ?? "local";
    if (!checkIp(`ws:${ip}`, 25)) {
      socket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n");
      socket.destroy();
      return;
    }
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const wsMatch = /^\/api\/rooms\/([A-Z0-9]+)\/ws$/i.exec(url.pathname);
    const key = req.headers["sec-websocket-key"];
    if (!wsMatch || typeof key !== "string") {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }

    const code = wsMatch[1].toUpperCase();
    const engine = rooms.get(code);
    if (!engine || engine.record.phase === "closed") {
      socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
      socket.destroy();
      return;
    }

    const now = Date.now();
    const accept = crypto
      .createHash("sha1")
      .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
      .digest("base64");

    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "",
        "",
      ].join("\r\n"),
    );

    let set = socketsByRoom.get(code);
    if (!set) {
      set = new Set();
      socketsByRoom.set(code, set);
    }

    const client: ClientSocket = {
      socket,
      participantId: null,
      roomCode: code,
      msgWindow: { resetAt: now + 1000, count: 0 },
    };
    set.add(client);

    const authTimer = setTimeout(() => {
      if (!client.participantId && !socket.destroyed) {
        sendWs(socket, {
          type: "error",
          code: "UNAUTHORIZED",
          message: "Authentication timeout.",
        });
        socket.end();
      }
    }, 5000);

    let buffer = Buffer.alloc(0);

    const handleClose = () => {
      clearTimeout(authTimer);
      const pid = client.participantId;
      client.participantId = null;
      const roomSet = socketsByRoom.get(code);
      if (roomSet) {
        roomSet.delete(client);
        if (pid) {
          const stillConnected = [...roomSet].some(
            (c) => c.participantId === pid,
          );
          if (!stillConnected && engine.setConnected(pid, false, Date.now())) {
            broadcastRoom(code, engine, Date.now());
          }
        }
      }
    };

    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 2) {
        const b0 = buffer[0];
        const b1 = buffer[1];
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (buffer.length < 4) return;
          payloadLen = buffer.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (buffer.length < 10) return;
          payloadLen = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }

        const maskLen = masked ? 4 : 0;
        const frameLen = offset + maskLen + payloadLen;
        if (payloadLen > MAX_PAYLOAD_BYTES * 2) {
          sendWs(socket, {
            type: "error",
            code: "PAYLOAD_TOO_LARGE",
            message: "Message exceeds size limit.",
          });
          socket.destroy();
          return;
        }
        if (buffer.length < frameLen) return;

        let payload = buffer.subarray(offset + maskLen, frameLen);
        if (masked) {
          const mask = buffer.subarray(offset, offset + 4);
          const unmasked = Buffer.alloc(payloadLen);
          for (let i = 0; i < payloadLen; i++) {
            unmasked[i] = payload[i] ^ mask[i % 4];
          }
          payload = unmasked;
        }
        buffer = buffer.subarray(frameLen);

        if (opcode === 0x8) {
          socket.end();
          return;
        }
        if (opcode === 0x9) {
          socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload]));
          continue;
        }
        if (opcode !== 0x1) continue;

        const msgNow = Date.now();
        if (msgNow > client.msgWindow.resetAt) {
          client.msgWindow.resetAt = msgNow + 1000;
          client.msgWindow.count = 0;
        }
        client.msgWindow.count += 1;
        if (client.msgWindow.count > 25) {
          sendWs(socket, {
            type: "error",
            code: "RATE_LIMITED",
            message: "Too many messages; slow down.",
          });
          continue;
        }

        const text = payload.toString("utf8");
        if (text.length > MAX_PAYLOAD_BYTES) {
          sendWs(socket, {
            type: "error",
            code: "PAYLOAD_TOO_LARGE",
            message: "Message exceeds size limit.",
          });
          continue;
        }

        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          sendWs(socket, {
            type: "error",
            code: "INVALID_JSON",
            message: "Malformed JSON.",
          });
          continue;
        }

        const parsed = parseClientMessage(json);
        if (!parsed) {
          sendWs(socket, {
            type: "error",
            code: "INVALID_MESSAGE",
            message: "Invalid message schema.",
          });
          continue;
        }

        if (!client.participantId) {
          if (parsed.type !== "auth") {
            sendWs(socket, {
              type: "error",
              code: "UNAUTHORIZED",
              message: "Authenticate before sending actions.",
            });
            socket.end();
            return;
          }
          const player = engine.authenticate(parsed.token, msgNow);
          if (!player) {
            sendWs(socket, {
              type: "error",
              code: "UNAUTHORIZED",
              message: "Invalid participant token.",
            });
            socket.end();
            return;
          }
          clearTimeout(authTimer);
          const roomSet = socketsByRoom.get(code);
          if (roomSet) {
            for (const existing of [...roomSet]) {
              if (existing !== client && existing.participantId === player.id) {
                existing.participantId = null;
                roomSet.delete(existing);
                try {
                  existing.socket.write(encodeFrame("", 0x8));
                  existing.socket.destroy();
                } catch {
                  // ignore
                }
              }
            }
          }
          client.participantId = player.id;
          engine.setConnected(player.id, true, msgNow);
          sendWs(socket, {
            type: "state_sync",
            state: engine.toPublicState(msgNow),
          });
          broadcastRoom(code, engine, msgNow);
          continue;
        }

        if (parsed.type === "auth") {
          continue;
        }

        if (parsed.type === "ping") {
          sendWs(socket, {
            type: "pong",
            clientTime: parsed.clientTime,
            serverTime: msgNow,
          });
          continue;
        }

        const result = engine.handleMessage(client.participantId, parsed, msgNow);
        if (!result.ok) {
          sendWs(socket, {
            type: "error",
            code: result.errorCode ?? "ACTION_REJECTED",
            message: result.errorMessage ?? "Action rejected.",
          });
          continue;
        }

        if (result.changed) {
          scheduleRoomTimers(code, engine);
          broadcastRoom(code, engine, msgNow);
        }
      }
    });

    socket.on("close", handleClose);
    socket.on("error", handleClose);
  });

  const host = process.env.HOST ?? "127.0.0.1";
  return new Promise<{
    server: http.Server;
    port: number;
    close: () => Promise<void>;
  }>((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        server,
        port: actualPort,
        close: () =>
          new Promise<void>((resClose) => {
            for (const timer of countdownTimers.values()) clearTimeout(timer);
            countdownTimers.clear();
            for (const set of socketsByRoom.values()) {
              for (const c of set) c.socket.destroy();
            }
            server.close(() => resClose());
          }),
      });
    });
  });
}

// Start directly when invoked as CLI (`node --experimental-strip-types worker/src/localDevServer.ts`)
if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("localDevServer.ts")
) {
  startLocalMultiplayerServer().then(({ port }) => {
    console.log(`A Perm local multiplayer server listening on http://127.0.0.1:${port}`);
  });
}
