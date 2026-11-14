import type { DurableObjectState, WorkerEnv } from "./cfTypes";
import {
  MAX_PAYLOAD_BYTES,
  isValidRoomCode,
  type ServerMessage,
} from "./protocol";
import { RoomEngine, parseClientMessage, type RoomRecord } from "./roomEngine";

export class RoomDurableObject {
  private ctx: DurableObjectState;
  private engine: RoomEngine | null = null;
  private initialized = false;
  private msgWindowBySocket = new WeakMap<WebSocket, { resetAt: number; count: number }>();

  constructor(ctx: DurableObjectState, _env: WorkerEnv) {
    this.ctx = ctx;
  }

  private ensureSchema() {
    if (this.initialized) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS room_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        data TEXT NOT NULL
      )
    `);
    this.initialized = true;
  }

  private loadEngine(): RoomEngine | null {
    this.ensureSchema();
    if (this.engine) return this.engine;
    const rows = this.ctx.storage.sql
      .exec<{ data: string }>("SELECT data FROM room_state WHERE id = 1")
      .toArray();
    if (rows.length === 0) return null;
    try {
      const record = JSON.parse(rows[0].data) as RoomRecord;
      this.engine = new RoomEngine(record);
      return this.engine;
    } catch {
      return null;
    }
  }

  private persist(engine: RoomEngine) {
    this.ensureSchema();
    this.ctx.storage.sql.exec(
      `INSERT INTO room_state (id, data) VALUES (1, ?)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
      JSON.stringify(engine.record),
    );
  }

  private async scheduleAlarm(engine: RoomEngine) {
    const r = engine.record;
    if (r.phase === "closed") return;
    const target =
      r.phase === "countdown" && r.countdownEndAt !== null
        ? Math.min(r.countdownEndAt, r.expiresAt)
        : r.expiresAt;
    await this.ctx.storage.setAlarm(target);
  }

  private broadcast(engine: RoomEngine, now = Date.now()) {
    const payload: ServerMessage = {
      type: "state_sync",
      state: engine.toPublicState(now),
    };
    const json = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(json);
      } catch {
        // Closed socket will be cleaned up by webSocketClose
      }
    }
  }

  private sendError(ws: WebSocket, code: string, message: string) {
    const payload: ServerMessage = { type: "error", code, message };
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === "POST" && url.pathname === "/internal/create") {
      const existing = this.loadEngine();
      if (existing && existing.record.phase !== "closed") {
        return Response.json(
          { error: "ROOM_EXISTS", message: "Room code collision; retry." },
          { status: 409 },
        );
      }
      const body = (await request.json().catch(() => null)) as {
        roomCode?: unknown;
        nickname?: unknown;
        eventId?: unknown;
      } | null;
      if (!body || !isValidRoomCode(body.roomCode)) {
        return Response.json(
          { error: "INVALID_REQUEST", message: "Invalid room creation request." },
          { status: 400 },
        );
      }
      const created = RoomEngine.create(body.roomCode, body.nickname, body.eventId, now);
      if ("errorCode" in created) {
        return Response.json(
          { error: created.errorCode, message: created.errorMessage },
          { status: 400 },
        );
      }
      this.engine = created.engine;
      this.persist(created.engine);
      await this.scheduleAlarm(created.engine);
      return Response.json(
        {
          roomCode: created.engine.record.roomCode,
          participantId: created.hostId,
          participantToken: created.hostToken,
          state: created.engine.toPublicState(now),
        },
        { status: 201 },
      );
    }

    if (request.method === "POST" && url.pathname === "/internal/join") {
      const engine = this.loadEngine();
      if (!engine) {
        return Response.json(
          { error: "ROOM_NOT_FOUND", message: "Room not found." },
          { status: 404 },
        );
      }
      const body = (await request.json().catch(() => null)) as {
        nickname?: unknown;
        participantToken?: unknown;
      } | null;
      const joined = engine.join(
        body?.nickname,
        typeof body?.participantToken === "string" ? body.participantToken : undefined,
        now,
      );
      if ("errorCode" in joined) {
        const status =
          joined.errorCode === "ROOM_FULL"
            ? 409
            : joined.errorCode === "ROOM_CLOSED"
              ? 410
              : 400;
        return Response.json(
          { error: joined.errorCode, message: joined.errorMessage },
          { status },
        );
      }
      this.persist(engine);
      await this.scheduleAlarm(engine);
      this.broadcast(engine, now);
      return Response.json({
        roomCode: engine.record.roomCode,
        participantId: joined.participantId,
        participantToken: joined.participantToken,
        reconnected: joined.reconnected,
        state: engine.toPublicState(now),
      });
    }

    if (request.headers.get("Upgrade") === "websocket") {
      const engine = this.loadEngine();
      if (!engine) {
        return new Response("Room not found", { status: 404 });
      }
      const token = url.searchParams.get("token");
      const player = engine.authenticate(token, now);
      if (!player) {
        return new Response("Unauthorized", { status: 401 });
      }

      const pair = new (globalThis as unknown as {
        WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };
      }).WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      // Close any previous socket for the same participant (two-tab handling)
      for (const existingWs of this.ctx.getWebSockets(player.id)) {
        try {
          existingWs.close(4001, "Replaced by newer connection");
        } catch {
          // ignore
        }
      }

      this.ctx.acceptWebSocket(server, [player.id]);
      engine.setConnected(player.id, true, now);
      this.persist(engine);
      await this.scheduleAlarm(engine);

      const syncMsg: ServerMessage = {
        type: "state_sync",
        state: engine.toPublicState(now),
      };
      server.send(JSON.stringify(syncMsg));
      this.broadcast(engine, now);

      return new Response(null, {
        status: 101,
        webSocket: client,
      } as ResponseInit & { webSocket: WebSocket });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const now = Date.now();
    const engine = this.loadEngine();
    if (!engine) {
      this.sendError(ws, "ROOM_NOT_FOUND", "Room no longer exists.");
      ws.close(1008, "Room not found");
      return;
    }

    const rate = this.msgWindowBySocket.get(ws) ?? { resetAt: now + 1000, count: 0 };
    if (now > rate.resetAt) {
      rate.resetAt = now + 1000;
      rate.count = 0;
    }
    rate.count += 1;
    this.msgWindowBySocket.set(ws, rate);
    if (rate.count > 25) {
      this.sendError(ws, "RATE_LIMITED", "Too many messages; slow down.");
      return;
    }

    const text =
      typeof message === "string"
        ? message
        : new TextDecoder().decode(message);
    if (text.length > MAX_PAYLOAD_BYTES) {
      this.sendError(ws, "PAYLOAD_TOO_LARGE", "Message exceeds size limit.");
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      this.sendError(ws, "INVALID_JSON", "Malformed JSON payload.");
      return;
    }

    const clientMsg = parseClientMessage(parsedJson);
    if (!clientMsg) {
      this.sendError(ws, "INVALID_MESSAGE", "Invalid message schema.");
      return;
    }

    const tags = this.ctx.getTags(ws);
    const participantId = tags[0];
    if (!participantId) {
      this.sendError(ws, "UNAUTHORIZED", "Missing participant identity.");
      ws.close(1008, "Unauthorized");
      return;
    }

    if (clientMsg.type === "ping") {
      const pong: ServerMessage = {
        type: "pong",
        clientTime: clientMsg.clientTime,
        serverTime: now,
      };
      ws.send(JSON.stringify(pong));
      return;
    }

    const result = engine.handleMessage(participantId, clientMsg, now);
    if (!result.ok) {
      this.sendError(
        ws,
        result.errorCode ?? "ACTION_REJECTED",
        result.errorMessage ?? "Action rejected.",
      );
      return;
    }

    if (result.changed) {
      this.persist(engine);
      await this.scheduleAlarm(engine);
      this.broadcast(engine, now);
    }
  }

  async webSocketClose(ws: WebSocket) {
    const now = Date.now();
    const engine = this.loadEngine();
    if (!engine) return;
    const tags = this.ctx.getTags(ws);
    const participantId = tags[0];
    if (!participantId) return;
    // Only mark disconnected if no other active socket remains for this participant
    const remaining = this.ctx
      .getWebSockets(participantId)
      .filter((other) => other !== ws);
    if (remaining.length === 0 && engine.setConnected(participantId, false, now)) {
      this.persist(engine);
      this.broadcast(engine, now);
    }
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    const now = Date.now();
    const engine = this.loadEngine();
    if (!engine) return;
    if (engine.advanceTimers(now)) {
      this.persist(engine);
      await this.scheduleAlarm(engine);
      this.broadcast(engine, now);
    }
  }
}
