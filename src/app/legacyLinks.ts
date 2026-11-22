export type LegacyShareType = "challenge" | "ghost";

export interface LegacyEntryResolution {
  route: string;
  roomCode: string | null;
  shareHash: string | null;
  shareType: LegacyShareType | null;
}

const SHARE_PREFIX = "#aperm-share=";
const MAX_SHARE_LENGTH = 50000;

let pendingShareHash: string | null = null;
const shareListeners = new Set<() => void>();

export function parseRoomQuery(search: string): string | null {
  if (!search) return null;
  const normalized = search.startsWith("?") ? search.slice(1) : search;
  const raw = new URLSearchParams(normalized).get("room");
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(clean) ? clean : null;
}

export function normalizeShareHash(rawHash: string): string | null {
  if (!rawHash || rawHash.length > MAX_SHARE_LENGTH) return null;
  let value = rawHash.trim();
  if (value.startsWith("#/")) {
    value = `#${value.slice(2)}`;
  } else if (value.startsWith("/aperm-share=")) {
    value = `#${value.slice(1)}`;
  } else if (value.startsWith("aperm-share=")) {
    value = `#${value}`;
  }
  if (!value.startsWith(SHARE_PREFIX) || value.length <= SHARE_PREFIX.length) {
    return null;
  }
  if (value.length > MAX_SHARE_LENGTH) return null;
  return value;
}

export function peekLegacyShareType(rawHash: string): LegacyShareType | null {
  const normalized = normalizeShareHash(rawHash);
  if (!normalized) return null;
  try {
    const encoded = normalized
      .slice(SHARE_PREFIX.length)
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(encoded)));
    const parsed = JSON.parse(json) as { type?: unknown };
    if (parsed?.type === "ghost") return "ghost";
    if (parsed?.type === "challenge") return "challenge";
    return null;
  } catch {
    return null;
  }
}

export function resolveLegacyEntry(
  search: string,
  hash: string,
): LegacyEntryResolution | null {
  const shareHash = normalizeShareHash(hash);
  if (shareHash) {
    const shareType = peekLegacyShareType(shareHash);
    if (shareType === "challenge") {
      return {
        route: "/compete/challenges",
        roomCode: null,
        shareHash,
        shareType,
      };
    }
    if (shareType === "ghost") {
      return {
        route: "/compete/ghost",
        roomCode: null,
        shareHash,
        shareType,
      };
    }
  }

  const roomCode = parseRoomQuery(search);
  if (roomCode) {
    return {
      route: `/compete/battle/${roomCode}`,
      roomCode,
      shareHash: null,
      shareType: null,
    };
  }

  return null;
}

export function setPendingShareHash(hash: string | null): void {
  const normalized = hash ? normalizeShareHash(hash) : null;
  if (pendingShareHash === normalized) return;
  pendingShareHash = normalized;
  for (const listener of shareListeners) {
    listener();
  }
}

export function getPendingShareHash(): string | null {
  return pendingShareHash;
}

export function subscribePendingShare(listener: () => void): () => void {
  shareListeners.add(listener);
  return () => {
    shareListeners.delete(listener);
  };
}

export function normalizeLegacyUrlBeforeRouter(): LegacyEntryResolution | null {
  if (typeof window === "undefined") return null;
  const resolved = resolveLegacyEntry(
    window.location.search,
    window.location.hash,
  );
  if (!resolved) return null;

  if (resolved.shareHash) {
    setPendingShareHash(resolved.shareHash);
  }

  const url = new URL(window.location.href);
  if (resolved.roomCode) {
    url.searchParams.delete("room");
  }
  url.hash = `#${resolved.route}`;
  window.history.replaceState(null, "", url.toString());
  return resolved;
}
