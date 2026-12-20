import { getSupabaseClient } from "../accounts/supabaseClient";
import type { CommunityUsernameConsent } from "../community/usernameOptIn";
import type { EventId } from "../core/events";
import type { Penalty } from "../core/penalties";
import { resolveMultiplayerBaseUrl } from "../multiplayer/client";
import type {
  HighlightType,
  PublicationQuotaEntry,
  SourceMode,
} from "./eligibility";

export interface PublicSolve {
  id: string;
  eventId: EventId;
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

const OWNED_SOLVES_KEY = "aperm-owned-public-solves-v1";
const QUOTA_KEY = "aperm-pub-quota-v1";
const MAX_OWNED_TOKENS = 100;

interface OwnedTokenEntry {
  id: string;
  clientSolveId?: string;
  deleteToken: string;
  publishedAt: number;
}

function readOwnedMap(): OwnedTokenEntry[] {
  try {
    const raw = localStorage.getItem(OWNED_SOLVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OwnedTokenEntry =>
        !!item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.deleteToken === "string",
    );
  } catch {
    return [];
  }
}

function writeOwnedMap(entries: OwnedTokenEntry[]) {
  try {
    localStorage.setItem(
      OWNED_SOLVES_KEY,
      JSON.stringify(entries.slice(0, MAX_OWNED_TOKENS)),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function readPublicationQuota(): PublicationQuotaEntry[] {
  try {
    const raw = localStorage.getItem(QUOTA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    return parsed.filter(
      (item): item is PublicationQuotaEntry =>
        !!item &&
        typeof item === "object" &&
        typeof item.solveId === "string" &&
        typeof item.publishedAt === "number" &&
        item.publishedAt >= cutoff,
    );
  } catch {
    return [];
  }
}

export function recordPublicationQuota(entry: PublicationQuotaEntry) {
  try {
    const current = readPublicationQuota().filter((q) => q.solveId !== entry.solveId);
    current.unshift(entry);
    localStorage.setItem(QUOTA_KEY, JSON.stringify(current.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function removePublicationQuota(solveId: string) {
  try {
    const current = readPublicationQuota().filter((q) => q.solveId !== solveId);
    localStorage.setItem(QUOTA_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function getOwnedPublicSolveIds(): Set<string> {
  return new Set(readOwnedMap().map((e) => e.id));
}

export function getPublicIdForClientSolve(clientSolveId: string): string | null {
  return readOwnedMap().find((e) => e.clientSolveId === clientSolveId)?.id ?? null;
}

export function getCommunityBaseUrl(): string | null {
  return resolveMultiplayerBaseUrl();
}

export async function fetchCommunitySolves(options?: {
  eventId?: EventId | "all";
  highlight?: "all" | "pb" | "fast";
  limit?: number;
  before?: string | null;
  signal?: AbortSignal;
}): Promise<
  | { ok: true; solves: PublicSolve[]; nextCursor: string | null }
  | { ok: false; unavailable: boolean; aborted?: boolean; message: string }
> {
  const baseUrl = getCommunityBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      unavailable: true,
      message: "Community server URL is not configured.",
    };
  }
  const url = new URL(`${baseUrl}/api/community/solves`);
  if (options?.eventId && options.eventId !== "all") {
    url.searchParams.set("event", options.eventId);
  }
  if (options?.highlight && options.highlight !== "all") {
    url.searchParams.set("highlight", options.highlight);
  }
  if (options?.limit) {
    url.searchParams.set("limit", String(options.limit));
  }
  if (options?.before) {
    url.searchParams.set("before", options.before);
  }

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      signal: options?.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        unavailable: res.status >= 500,
        message: "Could not load Community Highlights.",
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      solves?: PublicSolve[];
      nextCursor?: string | null;
    };
    if (!data.ok || !Array.isArray(data.solves)) {
      return {
        ok: false,
        unavailable: false,
        message: "Unexpected response from community service.",
      };
    }
    // Defensive client-side exclusion of any DNF entry
    const clean = data.solves.filter(
      (s) =>
        typeof s.effectiveMs === "number" &&
        Number.isFinite(s.effectiveMs) &&
        (s.inspectionPenalty as string) !== "dnf" &&
        (s.manualPenalty as string) !== "dnf",
    );
    return {
      ok: true,
      solves: clean,
      nextCursor: data.nextCursor ?? null,
    };
  } catch (err) {
    if (
      options?.signal?.aborted ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      return {
        ok: false,
        aborted: true,
        unavailable: false,
        message: "Request cancelled.",
      };
    }
    return {
      ok: false,
      unavailable: true,
      message: "Community service is currently unreachable.",
    };
  }
}

export type PublishResult =
  | { ok: true; solve: PublicSolve }
  | { ok: false; retryable: boolean; message: string };

export async function publishCommunitySolveDetailed(input: {
  clientSolveId?: string;
  eventId: EventId;
  scramble: string;
  durationMs: number;
  inspectionPenalty: Penalty;
  manualPenalty: Penalty;
  displayName: string;
  highlightType: HighlightType;
  isFastSolve: boolean;
  sourceMode?: SourceMode;
  usernameConsent?: CommunityUsernameConsent;
}): Promise<PublishResult> {
  if (input.inspectionPenalty === "dnf" || input.manualPenalty === "dnf") {
    return { ok: false, retryable: false, message: "DNF solves cannot be published." };
  }
  const baseUrl = getCommunityBaseUrl();
  if (!baseUrl) {
    return { ok: false, retryable: true, message: "Community service URL is not configured." };
  }
  if (!input.scramble.trim()) {
    return { ok: false, retryable: false, message: "Solve has no scramble to publish." };
  }

  try {
    const { usernameConsent, ...solve } = input;
    const headers = new Headers({ "Content-Type": "application/json" });
    if (usernameConsent) {
      const target = new URL(baseUrl);
      if (target.protocol !== "https:" && !(import.meta.env.DEV && target.hostname === "127.0.0.1")) {
        return { ok: false, retryable: false, message: "Username sharing needs a secure Community server." };
      }
      const { data } = await (await getSupabaseClient()).auth.getSession();
      if (!data.session || data.session.user.id !== usernameConsent.accountId) {
        return { ok: false, retryable: false, message: "Sign in again to share with your username." };
      }
      headers.set("Authorization", `Bearer ${data.session.access_token}`);
    }
    const res = await fetch(`${baseUrl}/api/community/solves`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...solve, ...(usernameConsent ? { communityUsername: usernameConsent.username } : {}) }),
      redirect: "error",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => null) as { error?: string; message?: string } | null;
      return {
        ok: false,
        retryable: res.status >= 500 || res.status === 429 || res.status === 408,
        message: error?.error === "COMMUNITY_IDENTITY" && error.message ? error.message : `Could not publish solve (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      solve?: PublicSolve;
      deleteToken?: string;
    };
    if (data.ok && data.solve) {
      if (data.deleteToken) {
        const current = readOwnedMap().filter((e) => e.id !== data.solve!.id);
        current.unshift({
          id: data.solve.id,
          ...(input.clientSolveId ? { clientSolveId: input.clientSolveId } : {}),
          deleteToken: data.deleteToken,
          publishedAt: data.solve.publishedAt,
        });
        writeOwnedMap(current);
      }
      if (input.clientSolveId) {
        recordPublicationQuota({
          solveId: input.clientSolveId,
          eventId: input.eventId,
          highlightType: input.highlightType,
          publishedAt: data.solve.publishedAt,
        });
      }
      return { ok: true, solve: data.solve };
    }
    return { ok: false, retryable: true, message: "Unexpected response when publishing solve." };
  } catch {
    return { ok: false, retryable: true, message: "Network error while publishing solve." };
  }
}

export async function publishCommunitySolve(input: {
  clientSolveId?: string;
  eventId: EventId;
  scramble: string;
  durationMs: number;
  inspectionPenalty: Penalty;
  manualPenalty: Penalty;
  displayName: string;
  highlightType: HighlightType;
  isFastSolve: boolean;
  sourceMode?: SourceMode;
}): Promise<PublicSolve | null> {
  const res = await publishCommunitySolveDetailed(input);
  return res.ok ? res.solve : null;
}

export async function deleteCommunitySolve(
  id: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const baseUrl = getCommunityBaseUrl();
  if (!baseUrl) {
    return { ok: false, message: "Community service is not configured." };
  }
  const owned = readOwnedMap();
  const entry = owned.find((e) => e.id === id);
  if (!entry) {
    return {
      ok: false,
      message: "Only solves published from this browser can be deleted.",
    };
  }

  try {
    const res = await fetch(
      `${baseUrl}/api/community/solves/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${entry.deleteToken}`,
        },
      },
    );
    if (res.ok || res.status === 404) {
      writeOwnedMap(owned.filter((e) => e.id !== id));
      if (entry.clientSolveId) {
        removePublicationQuota(entry.clientSolveId);
      }
      return { ok: true };
    }
    const err = (await res.json().catch(() => null)) as {
      message?: string;
    } | null;
    return { ok: false, message: err?.message ?? "Could not delete solve." };
  } catch {
    return {
      ok: false,
      message: "Community service is currently unreachable.",
    };
  }
}
