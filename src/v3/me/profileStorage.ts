import { getSupabaseClient, isAccountSyncConfigured } from "../../accounts/supabaseClient";
import type { AccountScope } from "../../accounts/types";
import { isEventId, type EventId } from "../../core/events";
import { blobToDataUrl } from "./avatarCrop";

export interface ProfilePreferences {
  favoriteEvent: EventId;
  mainMethod: string;
  weeklyTarget: number;
  bio: string;
  avatarPath: string | null;
  avatarUpdatedAt: number | null;
}

export const DEFAULT_PROFILE_PREFERENCES: ProfilePreferences = {
  favoriteEvent: "333",
  mainMethod: "",
  weeklyTarget: 50,
  bio: "",
  avatarPath: null,
  avatarUpdatedAt: null,
};

const META_KEY_PREFIX = "aperm-profile-meta:v1:";
const AVATAR_KEY_PREFIX = "aperm-profile-avatar:v1:";

type ProfileRefresh = {
  scopeKey: string;
  prefs: ProfilePreferences;
  avatarDataUrl: string | null;
};
const profileListeners = new Set<(refresh?: ProfileRefresh) => void>();

export function subscribeProfileChanges(
  listener: (refresh?: ProfileRefresh) => void,
): () => void {
  profileListeners.add(listener);
  return () => {
    profileListeners.delete(listener);
  };
}

function notifyProfileChanges(refresh?: ProfileRefresh) {
  for (const listener of profileListeners) {
    listener(refresh);
  }
}

export function profileScopeKey(scope: AccountScope | null | undefined): string {
  if (scope?.kind === "account") {
    return `account:${scope.accountId}`;
  }
  return "guest";
}

export function sanitizeProfilePreferences(
  raw: Partial<ProfilePreferences> | null | undefined,
): ProfilePreferences {
  const favoriteEvent: EventId =
    raw?.favoriteEvent && isEventId(raw.favoriteEvent)
      ? raw.favoriteEvent
      : "333";
  const mainMethod =
    typeof raw?.mainMethod === "string" ? raw.mainMethod.trim().slice(0, 32) : "";
  const weeklyNum =
    typeof raw?.weeklyTarget === "number" && Number.isFinite(raw.weeklyTarget)
      ? Math.round(raw.weeklyTarget)
      : 50;
  const weeklyTarget = Math.max(0, Math.min(10000, weeklyNum));
  const bio = typeof raw?.bio === "string" ? raw.bio.trim().slice(0, 160) : "";
  const avatarPath =
    typeof raw?.avatarPath === "string" && raw.avatarPath.trim()
      ? raw.avatarPath.trim().slice(0, 256)
      : null;
  const avatarUpdatedAt =
    typeof raw?.avatarUpdatedAt === "number" && Number.isFinite(raw.avatarUpdatedAt)
      ? raw.avatarUpdatedAt
      : null;
  return {
    favoriteEvent,
    mainMethod,
    weeklyTarget,
    bio,
    avatarPath,
    avatarUpdatedAt,
  };
}

export function readCachedProfilePreferences(scopeKey: string): ProfilePreferences {
  try {
    const raw = localStorage.getItem(`${META_KEY_PREFIX}${scopeKey}`);
    if (!raw) return { ...DEFAULT_PROFILE_PREFERENCES };
    return sanitizeProfilePreferences(JSON.parse(raw) as Partial<ProfilePreferences>);
  } catch {
    return { ...DEFAULT_PROFILE_PREFERENCES };
  }
}

export function writeCachedProfilePreferences(
  scopeKey: string,
  prefs: ProfilePreferences,
): void {
  try {
    localStorage.setItem(`${META_KEY_PREFIX}${scopeKey}`, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function readCachedAvatarDataUrl(scopeKey: string): string | null {
  try {
    const raw = localStorage.getItem(`${AVATAR_KEY_PREFIX}${scopeKey}`);
    if (!raw || !raw.startsWith("data:image/")) return null;
    return raw;
  } catch {
    return null;
  }
}

export function writeCachedAvatarDataUrl(
  scopeKey: string,
  dataUrl: string | null,
): void {
  try {
    const key = `${AVATAR_KEY_PREFIX}${scopeKey}`;
    if (dataUrl && dataUrl.startsWith("data:image/")) {
      localStorage.setItem(key, dataUrl);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearCachedProfileScope(scopeKey: string): void {
  try {
    localStorage.removeItem(`${META_KEY_PREFIX}${scopeKey}`);
    localStorage.removeItem(`${AVATAR_KEY_PREFIX}${scopeKey}`);
  } catch {
    // ignore
  }
  notifyProfileChanges();
}

export async function syncPrivateProfileFromServer(
  accountId: string,
  isScopeActive?: () => boolean,
): Promise<{
  prefs: ProfilePreferences;
  avatarDataUrl: string | null;
} | null> {
  if (!isAccountSyncConfigured()) return null;
  const client = await getSupabaseClient();
  if (!client) return null;

  const scopeKey = `account:${accountId}`;
  const cachedBefore = readCachedProfilePreferences(scopeKey);
  const { data, error } = await client
    .from("user_profiles")
    .select(
      "favorite_event, main_method, weekly_target, bio, avatar_path, avatar_updated_at",
    )
    .eq("account_id", accountId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (isScopeActive && !isScopeActive()) {
    return null;
  }

  if (!data) {
    return null;
  }

  const prefs = sanitizeProfilePreferences({
    favoriteEvent: data.favorite_event as EventId,
    mainMethod: data.main_method,
    weeklyTarget: data.weekly_target,
    bio: data.bio,
    avatarPath: data.avatar_path,
    avatarUpdatedAt: data.avatar_updated_at
      ? Date.parse(data.avatar_updated_at)
      : null,
  });

  let avatarDataUrl = readCachedAvatarDataUrl(scopeKey);
  if (!prefs.avatarPath) {
    avatarDataUrl = null;
  } else if (!avatarDataUrl || cachedBefore.avatarPath !== prefs.avatarPath) {
    const { data: blob, error: dlError } = await client.storage
      .from("avatars")
      .download(prefs.avatarPath);
    if (isScopeActive && !isScopeActive()) {
      return null;
    }
    if (!dlError && blob) {
      avatarDataUrl = await blobToDataUrl(blob);
    }
  }

  if (isScopeActive && !isScopeActive()) {
    return null;
  }

  // A slow refresh must not replace a profile edit saved while it was in flight.
  if (JSON.stringify(readCachedProfilePreferences(scopeKey)) !== JSON.stringify(cachedBefore)) {
    return null;
  }
  writeCachedProfilePreferences(scopeKey, prefs);
  writeCachedAvatarDataUrl(scopeKey, avatarDataUrl);
  notifyProfileChanges({ scopeKey, prefs, avatarDataUrl });
  return { prefs, avatarDataUrl };
}

export async function saveProfilePreferences(
  scope: AccountScope | null | undefined,
  next: Pick<
    ProfilePreferences,
    "favoriteEvent" | "mainMethod" | "weeklyTarget" | "bio"
  >,
  isScopeActive?: () => boolean,
): Promise<ProfilePreferences> {
  const scopeKey = profileScopeKey(scope);
  const existing = readCachedProfilePreferences(scopeKey);
  const clean = sanitizeProfilePreferences({
    ...existing,
    favoriteEvent: next.favoriteEvent,
    mainMethod: next.mainMethod,
    weeklyTarget: next.weeklyTarget,
    bio: next.bio,
  });

  if (scope?.kind === "account" && isAccountSyncConfigured()) {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error("Account storage is unavailable offline.");
    }
    // Update only preference columns so another device's avatar_path/avatar_updated_at are never overwritten.
    const { error } = await client.from("user_profiles").upsert(
      {
        account_id: scope.accountId,
        favorite_event: clean.favoriteEvent,
        main_method: clean.mainMethod,
        weekly_target: clean.weeklyTarget,
        bio: clean.bio,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "account_id" },
    );
    if (error) {
      throw new Error(error.message);
    }
  }

  if (isScopeActive && !isScopeActive()) {
    return clean;
  }

  // Re-read latest cached avatar fields in case another operation updated them while awaiting server write.
  const latestCached = readCachedProfilePreferences(scopeKey);
  const merged = sanitizeProfilePreferences({
    ...clean,
    avatarPath: latestCached.avatarPath,
    avatarUpdatedAt: latestCached.avatarUpdatedAt,
  });
  writeCachedProfilePreferences(scopeKey, merged);
  notifyProfileChanges();
  return merged;
}

export async function saveCroppedAvatar({
  scope,
  blob,
  dataUrl,
  currentPrefs,
  isScopeActive,
}: {
  scope: AccountScope | null | undefined;
  blob: Blob;
  dataUrl: string;
  currentPrefs: ProfilePreferences;
  isScopeActive?: () => boolean;
}): Promise<ProfilePreferences> {
  const scopeKey = profileScopeKey(scope);
  const now = Date.now();
  const ext = blob.type === "image/png" ? "png" : "webp";

  if (scope?.kind !== "account") {
    const updated = sanitizeProfilePreferences({
      ...currentPrefs,
      avatarPath: `guest/avatar-${now}.${ext}`,
      avatarUpdatedAt: now,
    });
    writeCachedAvatarDataUrl(scopeKey, dataUrl);
    writeCachedProfilePreferences(scopeKey, updated);
    notifyProfileChanges();
    return updated;
  }

  if (!isAccountSyncConfigured()) {
    throw new Error("Account storage is unavailable offline.");
  }
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error("Account storage is unavailable offline.");
  }

  const previousAvatarPath = currentPrefs.avatarPath;
  const newPath = `${scope.accountId}/avatar-${now}.${ext}`;

  // 1. Upload new cropped object first (never delete prior objects before commit).
  const { error: uploadError } = await client.storage
    .from("avatars")
    .upload(newPath, blob, {
      contentType: blob.type || "image/webp",
      upsert: true,
    });
  if (uploadError) {
    throw new Error(uploadError.message);
  }

  // 2. Commit only avatar fields to user_profiles; roll back newly uploaded object if commit fails.
  const nowIso = new Date(now).toISOString();
  const { error: commitError } = await client.from("user_profiles").upsert(
    {
      account_id: scope.accountId,
      avatar_path: newPath,
      avatar_updated_at: nowIso,
      updated_at: nowIso,
    },
    { onConflict: "account_id" },
  );

  if (commitError) {
    await client.storage.from("avatars").remove([newPath]).catch(() => {});
    throw new Error(commitError.message);
  }

  // 3. Best-effort remove precisely the prior object (if any and distinct).
  if (previousAvatarPath && previousAvatarPath !== newPath) {
    await client.storage.from("avatars").remove([previousAvatarPath]).catch(() => {});
  }

  if (isScopeActive && !isScopeActive()) {
    return sanitizeProfilePreferences({
      ...currentPrefs,
      avatarPath: newPath,
      avatarUpdatedAt: now,
    });
  }

  const latestCached = readCachedProfilePreferences(scopeKey);
  const updated = sanitizeProfilePreferences({
    ...latestCached,
    avatarPath: newPath,
    avatarUpdatedAt: now,
  });
  writeCachedProfilePreferences(scopeKey, updated);
  writeCachedAvatarDataUrl(scopeKey, dataUrl);
  notifyProfileChanges();
  return updated;
}

export async function removeSavedAvatar({
  scope,
  currentPrefs,
  isScopeActive,
}: {
  scope: AccountScope | null | undefined;
  currentPrefs: ProfilePreferences;
  isScopeActive?: () => boolean;
}): Promise<ProfilePreferences> {
  const scopeKey = profileScopeKey(scope);
  const expectedPath = currentPrefs.avatarPath;

  if (scope?.kind === "account") {
    if (!isAccountSyncConfigured()) {
      throw new Error("Account storage is unavailable offline.");
    }
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error("Account storage is unavailable offline.");
    }

    if (expectedPath) {
      // Conditional clear ensures we don't erase a newer avatar uploaded from another device.
      const { data: clearedRows, error: clearError } = await client
        .from("user_profiles")
        .update({
          avatar_path: null,
          avatar_updated_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("account_id", scope.accountId)
        .eq("avatar_path", expectedPath)
        .select("account_id");

      if (clearError) {
        throw new Error(clearError.message);
      }

      if (!clearedRows || clearedRows.length === 0) {
        // Another device changed or already removed the avatar; sync authoritative state instead.
        const synced = await syncPrivateProfileFromServer(scope.accountId, isScopeActive);
        if (synced) return synced.prefs;
      } else {
        const { error: rmError } = await client.storage
          .from("avatars")
          .remove([expectedPath]);
        if (rmError) {
          throw new Error(rmError.message);
        }
      }
    }
  }

  if (isScopeActive && !isScopeActive()) {
    return sanitizeProfilePreferences({
      ...currentPrefs,
      avatarPath: null,
      avatarUpdatedAt: null,
    });
  }

  writeCachedAvatarDataUrl(scopeKey, null);
  const latestCached = readCachedProfilePreferences(scopeKey);
  const updated = sanitizeProfilePreferences({
    ...latestCached,
    avatarPath: null,
    avatarUpdatedAt: null,
  });
  writeCachedProfilePreferences(scopeKey, updated);
  notifyProfileChanges();
  return updated;
}
