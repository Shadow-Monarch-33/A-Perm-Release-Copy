import type { DurableObjectState, WorkerEnv } from "./cfTypes";
import { getCommunityEventThresholdMs } from "../../src/core/communityThresholds";
import {
  generateCubingHandle,
  isValidCubingHandle,
} from "../../src/core/pseudonym";
import { sha256Hex, timingSafeEqualStr } from "./crypto";
import { validateEventScramble } from "./scrambleValidator";

export type HighlightType = "pb" | "near_pb" | "fast";
export type SourceMode = "timer" | "battle" | "challenge" | "ghost";

export interface PublicSolveRecord {
  id: string;
  eventId: string;
  scramble: string;
  durationMs: number;
  inspectionPenalty: "none" | "+2";
  manualPenalty: "none" | "+2";
  effectiveMs: number;
  displayName: string;
  highlightType: HighlightType;
  isFastSolve: boolean;
  sourceMode: SourceMode;
  publishedAt: number;
}

interface StoredRow {
  id: string;
  client_solve_id: string | null;
  event_id: string;
  scramble: string;
  duration_ms: number;
  inspection_penalty: "none" | "+2" | "dnf";
  manual_penalty: "none" | "+2" | "dnf";
  effective_ms: number | null;
  display_name: string;
  highlight_type: string | null;
  is_fast_solve: number | null;
  source_mode: string | null;
  published_at: number;
  delete_token: string;
}

const VALID_PENALTIES = new Set(["none", "+2", "dnf"]);
const VALID_HIGHLIGHTS = new Set<HighlightType>(["pb", "near_pb", "fast"]);
const VALID_SOURCES = new Set<SourceMode>(["timer", "battle", "challenge", "ghost"]);
const MAX_STORED_SOLVES = 500;
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

export function computeEffectiveMs(
  durationMs: number,
  inspectionPenalty: "none" | "+2" | "dnf",
  manualPenalty: "none" | "+2" | "dnf",
): number | null {
  if (inspectionPenalty === "dnf" || manualPenalty === "dnf") return null;
  let total = durationMs;
  if (inspectionPenalty === "+2") total += 2000;
  if (manualPenalty === "+2") total += 2000;
  return Math.round(total);
}

export function validatePublicSolveInput(body: unknown, verifiedUsername?: string):
  | {
      ok: true;
      data: {
        clientSolveId?: string;
        eventId: string;
        scramble: string;
        durationMs: number;
        inspectionPenalty: "none" | "+2";
        manualPenalty: "none" | "+2";
        effectiveMs: number;
        displayName: string;
        highlightType: HighlightType;
        isFastSolve: boolean;
        sourceMode: SourceMode;
      };
    }
  | { ok: false; error: string; message: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "INVALID_PAYLOAD", message: "Invalid solve payload." };
  }
  const b = body as Record<string, unknown>;
  const thresholdMs = getCommunityEventThresholdMs(b.eventId);
  if (typeof b.eventId !== "string" || thresholdMs === null) {
    return { ok: false, error: "INVALID_EVENT", message: "Unsupported puzzle event." };
  }

  const scrambleCheck = validateEventScramble(b.eventId, b.scramble);
  if (!scrambleCheck.ok) {
    return {
      ok: false,
      error: "INVALID_SCRAMBLE",
      message: scrambleCheck.message,
    };
  }
  const scramble = scrambleCheck.scramble;

  if (
    typeof b.durationMs !== "number" ||
    !Number.isFinite(b.durationMs) ||
    b.durationMs <= 0 ||
    b.durationMs > 3_600_000
  ) {
    return {
      ok: false,
      error: "INVALID_DURATION",
      message: "Duration must be between 1 and 3,600,000 ms.",
    };
  }
  const inspectionPenalty = b.inspectionPenalty ?? "none";
  const manualPenalty = b.manualPenalty ?? "none";
  if (
    typeof inspectionPenalty !== "string" ||
    !VALID_PENALTIES.has(inspectionPenalty) ||
    typeof manualPenalty !== "string" ||
    !VALID_PENALTIES.has(manualPenalty)
  ) {
    return { ok: false, error: "INVALID_PENALTY", message: "Invalid penalty value." };
  }
  const insp = inspectionPenalty as "none" | "+2" | "dnf";
  const man = manualPenalty as "none" | "+2" | "dnf";
  const effectiveMs = computeEffectiveMs(b.durationMs, insp, man);
  if (effectiveMs === null || insp === "dnf" || man === "dnf") {
    return {
      ok: false,
      error: "DNF_NOT_ELIGIBLE",
      message: "DNF solves cannot be published to Community.",
    };
  }
  if (!(effectiveMs < thresholdMs)) {
    return {
      ok: false,
      error: "THRESHOLD_EXCEEDED",
      message: `Solve time must be strictly under ${thresholdMs / 1000}s for this event.`,
    };
  }

  let displayName: string;
  if (verifiedUsername && /^[A-Za-z0-9_]{3,24}$/.test(verifiedUsername)) {
    displayName = `@${verifiedUsername}`;
  } else if (b.displayName === undefined || b.displayName === null) {
    displayName = generateCubingHandle();
  } else if (typeof b.displayName !== "string") {
    return {
      ok: false,
      error: "INVALID_HANDLE",
      message: "Community highlights require a generated pseudonymous handle.",
    };
  } else {
    const trimmedName = b.displayName.trim();
    if (trimmedName.length === 0) {
      displayName = generateCubingHandle();
    } else if (!isValidCubingHandle(trimmedName)) {
      return {
        ok: false,
        error: "INVALID_HANDLE",
        message: "Community highlights require a generated pseudonymous handle.",
      };
    } else {
      displayName = trimmedName;
    }
  }

  let clientSolveId: string | undefined;
  if (typeof b.clientSolveId === "string") {
    const cleanId = b.clientSolveId.trim();
    if (/^[a-zA-Z0-9_-]{1,80}$/.test(cleanId)) {
      clientSolveId = cleanId;
    }
  }

  // Note: highlightType (pb / near_pb) remains client-reported against the guest's local
  // IndexedDB history, while eventId, scramble, handle, penalties, effectiveMs, and thresholdMs
  // are enforced server-side.
  const highlightType: HighlightType =
    typeof b.highlightType === "string" && VALID_HIGHLIGHTS.has(b.highlightType as HighlightType)
      ? (b.highlightType as HighlightType)
      : "pb";

  const isFastSolve = effectiveMs < thresholdMs;

  const sourceMode: SourceMode =
    typeof b.sourceMode === "string" && VALID_SOURCES.has(b.sourceMode as SourceMode)
      ? (b.sourceMode as SourceMode)
      : "timer";

  return {
    ok: true,
    data: {
      ...(clientSolveId ? { clientSolveId } : {}),
      eventId: b.eventId,
      scramble,
      durationMs: Math.round(b.durationMs),
      inspectionPenalty: insp,
      manualPenalty: man,
      effectiveMs,
      displayName,
      highlightType,
      isFastSolve,
      sourceMode,
    },
  };
}

function rowToPublic(row: StoredRow): PublicSolveRecord {
  const highlightType: HighlightType =
    row.highlight_type && VALID_HIGHLIGHTS.has(row.highlight_type as HighlightType)
      ? (row.highlight_type as HighlightType)
      : "fast";
  const sourceMode: SourceMode =
    row.source_mode && VALID_SOURCES.has(row.source_mode as SourceMode)
      ? (row.source_mode as SourceMode)
      : "timer";
  return {
    id: row.id,
    eventId: row.event_id,
    scramble: row.scramble,
    durationMs: row.duration_ms,
    inspectionPenalty: row.inspection_penalty === "+2" ? "+2" : "none",
    manualPenalty: row.manual_penalty === "+2" ? "+2" : "none",
    effectiveMs: row.effective_ms ?? row.duration_ms,
    displayName: row.display_name,
    highlightType,
    isFastSolve: Boolean(row.is_fast_solve),
    sourceMode,
    publishedAt: row.published_at,
  };
}

export class CommunityDurableObject {
  private ctx: DurableObjectState;
  private initialized = false;

  constructor(ctx: DurableObjectState, _env: WorkerEnv) {
    this.ctx = ctx;
  }

  private ensureSchema() {
    if (this.initialized) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS public_solves (
        id TEXT PRIMARY KEY,
        client_solve_id TEXT,
        event_id TEXT NOT NULL,
        scramble TEXT NOT NULL,
        duration_ms REAL NOT NULL,
        inspection_penalty TEXT NOT NULL,
        manual_penalty TEXT NOT NULL,
        effective_ms REAL,
        display_name TEXT NOT NULL,
        highlight_type TEXT NOT NULL DEFAULT 'pb',
        is_fast_solve INTEGER NOT NULL DEFAULT 0,
        source_mode TEXT NOT NULL DEFAULT 'timer',
        published_at INTEGER NOT NULL,
        delete_token TEXT NOT NULL
      )
    `);
    // Safe additive migrations for existing SQLite DO tables
    const cols = this.ctx.storage.sql
      .exec<{ name: string }>("PRAGMA table_info(public_solves)")
      .toArray()
      .map((c) => c.name);
    if (!cols.includes("client_solve_id")) {
      this.ctx.storage.sql.exec("ALTER TABLE public_solves ADD COLUMN client_solve_id TEXT");
    }
    if (!cols.includes("highlight_type")) {
      this.ctx.storage.sql.exec(
        "ALTER TABLE public_solves ADD COLUMN highlight_type TEXT NOT NULL DEFAULT 'pb'",
      );
    }
    if (!cols.includes("is_fast_solve")) {
      this.ctx.storage.sql.exec(
        "ALTER TABLE public_solves ADD COLUMN is_fast_solve INTEGER NOT NULL DEFAULT 0",
      );
    }
    if (!cols.includes("source_mode")) {
      this.ctx.storage.sql.exec(
        "ALTER TABLE public_solves ADD COLUMN source_mode TEXT NOT NULL DEFAULT 'timer'",
      );
    }
    this.ctx.storage.sql.exec(`
      CREATE INDEX IF NOT EXISTS idx_public_solves_time
      ON public_solves (published_at DESC, id DESC)
    `);
    this.ctx.storage.sql.exec(`
      CREATE INDEX IF NOT EXISTS idx_public_solves_event_time
      ON public_solves (event_id, published_at DESC, id DESC)
    `);
    this.ctx.storage.sql.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_public_solves_client_id
      ON public_solves (client_solve_id)
      WHERE client_solve_id IS NOT NULL
    `);
    // Clean up any previously published DNF rows immediately
    this.ctx.storage.sql.exec(
      "DELETE FROM public_solves WHERE effective_ms IS NULL OR inspection_penalty = 'dnf' OR manual_penalty = 'dnf'",
    );
    this.initialized = true;
  }

  private pruneExpired(now: number) {
    this.ctx.storage.sql.exec(
      "DELETE FROM public_solves WHERE published_at < ?",
      now - RETENTION_MS,
    );
  }

  async fetch(request: Request): Promise<Response> {
    this.ensureSchema();
    const url = new URL(request.url);
    const now = Date.now();

    if (request.method === "GET" && url.pathname === "/internal/solves") {
      this.pruneExpired(now);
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

      const conditions: string[] = [
        "effective_ms IS NOT NULL",
        "inspection_penalty != 'dnf'",
        "manual_penalty != 'dnf'",
      ];
      const params: unknown[] = [];

      if (event && getCommunityEventThresholdMs(event) !== null) {
        conditions.push("event_id = ?");
        params.push(event);
      }
      if (highlight === "pb") {
        conditions.push("highlight_type = 'pb'");
      } else if (highlight === "fast") {
        conditions.push("(is_fast_solve = 1 OR highlight_type = 'fast')");
      }
      if (beforeTime !== null && beforeId !== null) {
        conditions.push("(published_at < ? OR (published_at = ? AND id < ?))");
        params.push(beforeTime, beforeTime, beforeId);
      }

      const fetchCount = limit + 1;
      params.push(fetchCount);

      const rows = this.ctx.storage.sql
        .exec<StoredRow>(
          `SELECT * FROM public_solves
           WHERE ${conditions.join(" AND ")}
           ORDER BY published_at DESC, id DESC
           LIMIT ?`,
          ...params,
        )
        .toArray();

      const hasMore = rows.length > limit;
      const slice = hasMore ? rows.slice(0, limit) : rows;
      const last = slice[slice.length - 1];
      const nextCursor = hasMore && last ? `${last.published_at}:${last.id}` : null;

      return Response.json({
        ok: true,
        solves: slice.map(rowToPublic),
        nextCursor,
      });
    }

    if (request.method === "POST" && url.pathname === "/internal/solves") {
      const body = await request.json().catch(() => null);
      const validated = validatePublicSolveInput(body, request.headers.get("X-Aperm-Verified-Username") ?? undefined);
      if (!validated.ok) {
        return Response.json(
          { error: validated.error, message: validated.message },
          { status: 400 },
        );
      }

      const {
        clientSolveId,
        eventId,
        scramble,
        durationMs,
        inspectionPenalty,
        manualPenalty,
        effectiveMs,
        displayName,
        highlightType,
        isFastSolve,
        sourceMode,
      } = validated.data;

      const dedupHash = clientSolveId ? await sha256Hex(clientSolveId) : null;
      if (dedupHash) {
        const existing = this.ctx.storage.sql
          .exec<StoredRow>(
            "SELECT * FROM public_solves WHERE client_solve_id = ?",
            dedupHash,
          )
          .toArray();
        if (existing.length > 0) {
          return Response.json(
            {
              ok: true,
              solve: rowToPublic(existing[0]),
              deduplicated: true,
            },
            { status: 200 },
          );
        }
      }

      this.pruneExpired(now);
      const id = crypto.randomUUID();
      const deleteToken = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
      const deleteTokenHash = await sha256Hex(deleteToken);
      const publishedAt = now;

      this.ctx.storage.sql.exec(
        `INSERT INTO public_solves (
          id, client_solve_id, event_id, scramble, duration_ms, inspection_penalty,
          manual_penalty, effective_ms, display_name, highlight_type,
          is_fast_solve, source_mode, published_at, delete_token
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        dedupHash,
        eventId,
        scramble,
        durationMs,
        inspectionPenalty,
        manualPenalty,
        effectiveMs,
        displayName,
        highlightType,
        isFastSolve ? 1 : 0,
        sourceMode,
        publishedAt,
        deleteTokenHash,
      );

      this.ctx.storage.sql.exec(
        `DELETE FROM public_solves
         WHERE id NOT IN (
           SELECT id FROM public_solves ORDER BY published_at DESC, id DESC LIMIT ?
         )`,
        MAX_STORED_SOLVES,
      );

      const solve: PublicSolveRecord = {
        id,
        eventId,
        scramble,
        durationMs,
        inspectionPenalty,
        manualPenalty,
        effectiveMs,
        displayName,
        highlightType,
        isFastSolve,
        sourceMode,
        publishedAt,
      };

      return Response.json({ ok: true, solve, deleteToken }, { status: 201 });
    }

    const delMatch = /^\/internal\/solves\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
    if (request.method === "DELETE" && delMatch) {
      const id = delMatch[1];
      const authHeader = request.headers.get("Authorization") ?? "";
      const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      const token = bearer || (request.headers.get("X-Delete-Token") ?? "").trim();
      if (!token) {
        return Response.json(
          { error: "UNAUTHORIZED", message: "Delete token required." },
          { status: 401 },
        );
      }
      const existing = this.ctx.storage.sql
        .exec<{ delete_token: string }>(
          "SELECT delete_token FROM public_solves WHERE id = ?",
          id,
        )
        .toArray();
      if (existing.length === 0) {
        return Response.json(
          { error: "NOT_FOUND", message: "Solve not found." },
          { status: 404 },
        );
      }
      const stored = existing[0].delete_token;
      const candidate = SHA256_HEX_PATTERN.test(stored)
        ? await sha256Hex(token)
        : token;
      if (!timingSafeEqualStr(stored, candidate)) {
        return Response.json(
          { error: "FORBIDDEN", message: "Invalid delete token." },
          { status: 403 },
        );
      }
      this.ctx.storage.sql.exec("DELETE FROM public_solves WHERE id = ?", id);
      return Response.json({ ok: true });
    }

    const adminDelMatch = /^\/internal\/admin\/solves\/([a-zA-Z0-9-]+)$/.exec(
      url.pathname,
    );
    if (request.method === "DELETE" && adminDelMatch) {
      if (request.headers.get("X-Admin-Verified") !== "1") {
        return Response.json(
          { error: "FORBIDDEN", message: "Operator verification required." },
          { status: 403 },
        );
      }
      const id = adminDelMatch[1];
      const existing = this.ctx.storage.sql
        .exec<{ id: string }>("SELECT id FROM public_solves WHERE id = ?", id)
        .toArray();
      if (existing.length === 0) {
        return Response.json(
          { error: "NOT_FOUND", message: "Solve not found." },
          { status: 404 },
        );
      }
      this.ctx.storage.sql.exec("DELETE FROM public_solves WHERE id = ?", id);
      return Response.json({ ok: true });
    }

    return Response.json({ error: "NOT_FOUND", message: "Not found." }, { status: 404 });
  }
}
