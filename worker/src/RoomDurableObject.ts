import type {
  DurableObjectState,
  HibernatableWebSocket,
  WorkerEnv,
} from "./cfTypes";
import {
  MAX_PAYLOAD_BYTES,
  isValidRoomCode,
  type ServerMessage,
} from "./protocol";
import { RoomEngine, parseClientMessage, type RoomRecord } from "./roomEngine";

const CLOSED_PURGE_GRACE_MS = 5 * 60_000;

export class RoomDurableObject {
  private ctx: DurableObjectState;
  private engine: RoomEngine | null = null;
  private initialized = false;
  private msgWindowBySocket = new WeakMap<
    WebSocket,
    { resetAt: number; count: number }
  >();
  private participantBySocket = new WeakMap<WebSocket, string>();

  constructor(ctx: DurableObjectState, _env: WorkerEnv) {
    this.ctx = ctx;
  }

  private getSocketParticipantId(ws: HibernatableWebSocket): string | null {
    const cached = this.participantBySocket.get(ws);
    if (cached) return cached;
    try {
      const att = ws.deserializeAttachment?.() as
        | { participantId?: unknown }
        | null
        | undefined;
      if (att && typeof att.participantId === "string" && att.participantId) {
        this.participantBySocket.set(ws, att.participantId);
        return att.participantId;
      }
    } catch {
      // ignore attachment errors
    }
    return null;
  }

  private setSocketParticipantId(
    ws: HibernatableWebSocket,
    participantId: string | null,
  ) {
    if (participantId) {
      this.participantBySocket.set(ws, participantId);
    } else {
      this.participantBySocket.delete(ws);
    }
    try {
      ws.serializeAttachment?.({ participantId });
    } catch {
      // ignore if mock WebSocket lacks serializeAttachment
    }
  }

  private hasRoomTable(): boolean {
    const rows = this.ctx.storage.sql
      .exec<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='room_state'",
      )
      .toArray();
    return rows.length > 0;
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
    if (this.engine) return this.engine;
    if (!this.initialized && !this.hasRoomTable()) {
      return null;
    }
    this.initialized = true;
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

  private async scheduleAlarm(engine: RoomEngine, now = Date.now()) {
    const r = engine.record;
    if (r.phase === "closed") {
      await this.ctx.storage.setAlarm(now + CLOSED_PURGE_GRACE_MS);
      return;
    }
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
      if (!this.getSocketParticipantId(ws)) continue;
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
          {
            error: "INVALID_REQUEST",
            message: "Invalid room creation request.",
          },
          { status: 400 },
        );
      }
      const created = RoomEngine.create(
        body.roomCode,
        body.nickname,
        body.eventId,
        now,
      );
      if ("errorCode" in created) {
        return Response.json(
          { error: created.errorCode, message: created.errorMessage },
          { status: 400 },
        );
      }
      this.engine = created.engine;
      this.persist(created.engine);
      await this.scheduleAlarm(created.engine, now);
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

    if (request.method === "POST" && url.pathname === "/internal/invite-proof") {
      const body = await request.json().catch(() => null) as { participantToken?: unknown } | null;
      const engine = this.loadEngine();
      if (!engine?.canInviteGuest(body?.participantToken, now)) {
        return Response.json({ error: "INVITE_UNAVAILABLE", message: "Only the host of an open room can invite friends." }, { status: 409 });
      }
      return Response.json({});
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
        typeof body?.participantToken === "string"
          ? body.participantToken
          : undefined,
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
      await this.scheduleAlarm(engine, now);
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
      if (!engine || engine.record.phase === "closed") {
        return new Response("Room not found", { status: 404 });
      }

      const pair = new (globalThis as unknown as {
        WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };
      }).WebSocketPair();
      const client = pair[0];
      const server = pair[1] as HibernatableWebSocket;

      this.ctx.acceptWebSocket(server, ["pending"]);
      this.setSocketParticipantId(server, null);

      return new Response(null, {
        status: 101,
        webSocket: client,
      } as ResponseInit & { webSocket: WebSocket });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(
    ws: HibernatableWebSocket,
    message: string | ArrayBuffer,
  ) {
    const now = Date.now();
    const engine = this.loadEngine();
    if (!engine) {
      this.sendError(ws, "ROOM_NOT_FOUND", "Room no longer exists.");
      ws.close(1008, "Room not found");
      return;
    }

    const rate = this.msgWindowBySocket.get(ws) ?? {
      resetAt: now + 1000,
      count: 0,
    };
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

    if ((typeof message === "string" ? message.length : message.byteLength) > MAX_PAYLOAD_BYTES) {
      this.sendError(ws, "PAYLOAD_TOO_LARGE", "Message exceeds size limit.");
      return;
    }
    const text =
      typeof message === "string"
        ? message
        : new TextDecoder().decode(message);
    if (typeof message === "string" && new TextEncoder().encode(text).byteLength > MAX_PAYLOAD_BYTES) {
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

    let participantId = this.getSocketParticipantId(ws);
    if (!participantId) {
      if (clientMsg.type !== "auth") {
        this.sendError(ws, "UNAUTHORIZED", "Authenticate before sending actions.");
        ws.close(4001, "Unauthorized");
        return;
      }
      const player = engine.authenticate(clientMsg.token, now);
      if (!player) {
        this.sendError(ws, "UNAUTHORIZED", "Invalid participant token.");
        ws.close(4001, "Unauthorized");
        return;
      }
      participantId = player.id;
      this.setSocketParticipantId(ws, player.id);

      // Replace any previous socket for the same participant (two-tab handling)
      for (const existingWs of this.ctx.getWebSockets()) {
        if (
          existingWs !== ws &&
          this.getSocketParticipantId(existingWs) === player.id
        ) {
          this.setSocketParticipantId(existingWs, null);
          try {
            existingWs.close(4001, "Replaced by newer connection");
          } catch {
            // ignore
          }
        }
      }

      engine.setConnected(player.id, true, now);
      this.persist(engine);
      await this.scheduleAlarm(engine, now);

      const syncMsg: ServerMessage = {
        type: "state_sync",
        state: engine.toPublicState(now),
      };
      ws.send(JSON.stringify(syncMsg));
      this.broadcast(engine, now);
      return;
    }

    if (clientMsg.type === "auth") {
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
      await this.scheduleAlarm(engine, now);
      this.broadcast(engine, now);
    }
  }

  async webSocketClose(ws: HibernatableWebSocket) {
    const now = Date.now();
    const participantId = this.getSocketParticipantId(ws);
    this.setSocketParticipantId(ws, null);
    if (!participantId) return;

    const engine = this.loadEngine();
    if (!engine) return;

    const remaining = this.ctx
      .getWebSockets()
      .filter(
        (other) =>
          other !== ws && this.getSocketParticipantId(other) === participantId,
      );
    if (remaining.length === 0 && engine.setConnected(participantId, false, now)) {
      this.persist(engine);
      await this.scheduleAlarm(engine, now);
      this.broadcast(engine, now);
    }
  }

  async webSocketError(ws: HibernatableWebSocket) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    const now = Date.now();
    const engine = this.loadEngine();
    if (!engine) return;

    if (engine.record.phase === "closed") {
      const openSockets = this.ctx.getWebSockets();
      if (openSockets.length === 0) {
        await this.ctx.storage.deleteAll();
        this.engine = null;
        this.initialized = false;
        return;
      }
      for (const ws of openSockets) {
        try {
          ws.close(4004, "Room closed");
        } catch {
          // ignore
        }
      }
      await this.ctx.storage.setAlarm(now + 60_000);
      return;
    }

    if (engine.advanceTimers(now)) {
      this.persist(engine);
      await this.scheduleAlarm(engine, now);
      this.broadcast(engine, now);
    }
  }
}
