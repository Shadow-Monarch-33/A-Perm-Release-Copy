import type { EventId } from "../core/events";
import type {
  ClientMessage,
  ConnectionStatus,
  PublicRoomState,
  RoomCredentials,
  ServerMessage,
} from "./types";

const CREDS_PREFIX = "aperm-mp-creds-";
const LAST_ROOM_KEY = "aperm-mp-last-room";
const NICKNAME_KEY = "aperm-mp-nickname";

const DEV_PORTS = new Set(["6001", "6002", "5173", "4173"]);

export function isAllowedMultiplayerOrigin(rawUrl: string, isDev = import.meta.env.DEV): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.includes("*")) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    if (parsed.search || parsed.hash) return null;
    if (parsed.pathname !== "/" && parsed.pathname !== "") return null;
    const isLocalHost =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (!isDev && !isLocalHost && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function resolveMultiplayerBaseUrl(): string | null {
  const configured = import.meta.env.VITE_MULTIPLAYER_URL;
  if (typeof configured === "string" && configured.trim().length > 0) {
    return isAllowedMultiplayerOrigin(configured);
  }
  if (typeof window !== "undefined") {
    const { hostname, port } = window.location;
    if ((hostname === "localhost" || hostname === "127.0.0.1") && DEV_PORTS.has(port)) {
      return `http://${hostname}:6003`;
    }
  }
  return null;
}

export function toWebSocketUrl(httpBaseUrl: string, pathAndQuery: string): string {
  const url = new URL(pathAndQuery, `${httpBaseUrl}/`);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export function saveCredentials(creds: RoomCredentials): void {
  try {
    const code = creds.roomCode.toUpperCase();
    sessionStorage.setItem(`${CREDS_PREFIX}${code}`, JSON.stringify(creds));
    sessionStorage.setItem(LAST_ROOM_KEY, code);
    sessionStorage.setItem(NICKNAME_KEY, creds.nickname);
  } catch {
    // sessionStorage unavailable
  }
}

export function loadCredentials(roomCode: string): RoomCredentials | null {
  try {
    const raw = sessionStorage.getItem(`${CREDS_PREFIX}${roomCode.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RoomCredentials>;
    if (
      typeof parsed.roomCode === "string" &&
      typeof parsed.participantId === "string" &&
      typeof parsed.participantToken === "string" &&
      typeof parsed.nickname === "string"
    ) {
      return parsed as RoomCredentials;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearCredentials(roomCode: string): void {
  try {
    const code = roomCode.toUpperCase();
    sessionStorage.removeItem(`${CREDS_PREFIX}${code}`);
    if (sessionStorage.getItem(LAST_ROOM_KEY) === code) {
      sessionStorage.removeItem(LAST_ROOM_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadLastRoomCode(): string | null {
  try {
    return sessionStorage.getItem(LAST_ROOM_KEY);
  } catch {
    return null;
  }
}

export function loadSavedNickname(): string {
  try {
    return sessionStorage.getItem(NICKNAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveNickname(nickname: string): void {
  try {
    sessionStorage.setItem(NICKNAME_KEY, nickname);
  } catch {
    // ignore
  }
}

export class MultiplayerApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as {
    error?: string | { code?: string; message?: string };
    message?: string;
  } & T;
  if (!res.ok) {
    const code =
      typeof payload.error === "string"
        ? payload.error
        : payload.error?.code ?? "REQUEST_FAILED";
    const message =
      (typeof payload.error === "object" ? payload.error?.message : undefined) ??
      payload.message ??
      `Request failed (${res.status})`;
    throw new MultiplayerApiError(code, message, res.status);
  }
  return payload;
}

export async function createRoomHttp(
  nickname: string,
  eventId: EventId,
  social?: { actor: string; recipient: string },
): Promise<{
  roomCode: string;
  participantId: string;
  participantToken: string;
  state: PublicRoomState;
  socialProof?: string;
}> {
  const baseUrl = resolveMultiplayerBaseUrl();
  if (!baseUrl) {
    throw new MultiplayerApiError(
      "BACKEND_UNCONFIGURED",
      "Multiplayer server is not configured.",
      503,
    );
  }
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, eventId, ...(social ? { socialActor: social.actor, socialRecipient: social.recipient } : {}) }),
    });
  } catch {
    throw new MultiplayerApiError(
      "NETWORK_OFFLINE",
      "Could not reach the multiplayer server. Check your connection.",
      0,
    );
  }
  return parseJsonResponse(res);
}

export async function joinRoomHttp(
  roomCode: string,
  nickname: string,
  participantToken?: string,
): Promise<{
  roomCode: string;
  participantId: string;
  participantToken: string;
  reconnected: boolean;
  state: PublicRoomState;
}> {
  const baseUrl = resolveMultiplayerBaseUrl();
  if (!baseUrl) {
    throw new MultiplayerApiError(
      "BACKEND_UNCONFIGURED",
      "Multiplayer server is not configured.",
      503,
    );
  }
  const cleanCode = roomCode.trim().toUpperCase();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/rooms/${encodeURIComponent(cleanCode)}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, participantToken }),
    });
  } catch {
    throw new MultiplayerApiError(
      "NETWORK_OFFLINE",
      "Could not reach the multiplayer server. Check your connection.",
      0,
    );
  }
  return parseJsonResponse(res);
}

export interface RoomSocketCallbacks {
  onState: (state: PublicRoomState) => void;
  onStatus: (status: ConnectionStatus) => void;
  onError: (code: string, message: string) => void;
  onClockOffset: (offsetMs: number) => void;
}

export class RoomSocketClient {
  private ws: WebSocket | null = null;
  private authenticated = false;
  private disposed = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private attempts = 0;
  private lastStateVersion = -1;
  private clockOffsetMs = 0;
  private readonly creds: RoomCredentials;
  private readonly callbacks: RoomSocketCallbacks;

  constructor(creds: RoomCredentials, callbacks: RoomSocketCallbacks) {
    this.creds = creds;
    this.callbacks = callbacks;
  }

  connect(): void {
    if (this.disposed) return;
    const baseUrl = resolveMultiplayerBaseUrl();
    if (!baseUrl) {
      this.callbacks.onStatus("offline");
      return;
    }

    this.callbacks.onStatus(this.attempts > 0 ? "reconnecting" : "connecting");
    const wsUrl = toWebSocketUrl(
      baseUrl,
      `/api/rooms/${encodeURIComponent(this.creds.roomCode)}/ws`,
    );

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      this.authenticated = false;

      ws.addEventListener("open", () => {
        if (this.disposed || this.ws !== ws) return;
        ws.send(
          JSON.stringify({
            type: "auth",
            token: this.creds.participantToken,
          } satisfies ClientMessage),
        );
      });

      ws.addEventListener("message", (event) => {
        if (this.disposed || this.ws !== ws) return;
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          if (msg.type === "state_sync") {
            if (!this.authenticated) {
              // A raw socket can open even if the room rejects its credentials.
              // Only a room snapshot proves actions can be sent on this socket.
              this.authenticated = true;
              this.attempts = 0;
              this.callbacks.onStatus("connected");
              this.sendPing();
              this.pingTimer = window.setInterval(() => this.sendPing(), 10_000);
            }
            if (msg.state.stateVersion > this.lastStateVersion) {
              this.lastStateVersion = msg.state.stateVersion;
              const approxOffset = msg.state.serverTime - Date.now();
              if (this.clockOffsetMs === 0) {
                this.clockOffsetMs = approxOffset;
                this.callbacks.onClockOffset(approxOffset);
              }
              this.callbacks.onState(msg.state);
            }
          } else if (msg.type === "pong") {
            const now = Date.now();
            const rtt = Math.max(0, now - msg.clientTime);
            const sample = msg.serverTime - (msg.clientTime + rtt / 2);
            this.clockOffsetMs =
              this.clockOffsetMs === 0
                ? sample
                : Math.round(this.clockOffsetMs * 0.6 + sample * 0.4);
            this.callbacks.onClockOffset(this.clockOffsetMs);
          } else if (msg.type === "error") {
            this.callbacks.onError(msg.code, msg.message);
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.addEventListener("close", (event) => {
        if (this.disposed || this.ws !== ws) return;
        this.authenticated = false;
        this.clearPing();
        // 4001/4003 auth/room invalid -> stop reconnecting
        if (event.code === 4001 || event.code === 4003 || event.code === 4004) {
          this.callbacks.onStatus("disconnected");
          return;
        }
        this.scheduleReconnect();
      });

      ws.addEventListener("error", () => {
        // close event follows
      });
    } catch {
      this.scheduleReconnect();
    }
  }

  send(msg: ClientMessage): boolean {
    if (!this.authenticated || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  private sendPing(): void {
    this.send({ type: "ping", clientTime: Date.now() });
  }

  private scheduleReconnect(): void {
    if (this.disposed) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      this.callbacks.onStatus("offline");
    } else {
      this.callbacks.onStatus("reconnecting");
    }
    const delay = Math.min(8000, 600 * Math.pow(1.6, this.attempts));
    this.attempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearPing(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.clearPing();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, "client_leave");
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
