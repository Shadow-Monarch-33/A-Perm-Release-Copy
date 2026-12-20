export interface SqlStorageCursor<T = Record<string, unknown>> {
  toArray(): T[];
  one(): T;
}

export interface SqlStorage {
  exec<T = Record<string, unknown>>(
    query: string,
    ...bindings: unknown[]
  ): SqlStorageCursor<T>;
}

export interface DurableObjectStorage {
  sql: SqlStorage;
  getAlarm(): Promise<number | null>;
  setAlarm(scheduledTime: number | Date): Promise<void>;
  deleteAlarm(): Promise<void>;
  deleteAll(): Promise<void>;
}

export interface HibernatableWebSocket extends WebSocket {
  serializeAttachment?(attachment: unknown): void;
  deserializeAttachment?(): unknown;
}

export interface DurableObjectState {
  storage: DurableObjectStorage;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): HibernatableWebSocket[];
  getTags(ws: WebSocket): string[];
}

export interface DurableObjectStub {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

export interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStub;
}

export interface WorkerEnv {
  ROOMS: DurableObjectNamespace;
  COMMUNITY: DurableObjectNamespace;
  ALLOWED_ORIGINS?: string;
  ENVIRONMENT?: string;
  APP_VERSION?: string;
  COMMUNITY_AUTH_URL?: string;
  COMMUNITY_AUTH_PUBLISHABLE_KEY?: string;
  ADMIN_MODERATION_TOKEN?: string;
  SOCIAL_ROOM_PROOF_KEY?: string;
}
