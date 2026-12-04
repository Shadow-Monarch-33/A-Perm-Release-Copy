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

const profileListeners = new Set<() => void>();

export function subscribeProfileChanges(listener: () => void): () => void {
  profileListeners.add(listener);
  return () => {
    profileListeners.delete(listener);
  };
}

function notifyProfileChanges() {
  for (const listener of profileListeners) {
    listener();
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

export async function syncPrivateProfileFromServer(accountId: string): Promise<{
  prefs: ProfilePreferences;
  avatarDataUrl: string | null;
} | null> {
  if (!isAccountSyncConfigured()) return null;
  const client = await getSupabaseClient();
  if (!client) return null;

  const scopeKey = `account:${accountId}`;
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
  writeCachedProfilePreferences(scopeKey, prefs);

  let avatarDataUrl = readCachedAvatarDataUrl(scopeKey);
  if (!prefs.avatarPath) {
    writeCachedAvatarDataUrl(scopeKey, null);
    avatarDataUrl = null;
  } else {
    const { data: blob, error: dlError } = await client.storage
      .from("avatars")
      .download(prefs.avatarPath);
    if (!dlError && blob) {
      avatarDataUrl = await blobToDataUrl(blob);
      writeCachedAvatarDataUrl(scopeKey, avatarDataUrl);
    }
  }

  notifyProfileChanges();
  return { prefs, avatarDataUrl };
}

export async function saveProfilePreferences(
  scope: AccountScope | null | undefined,
  next: ProfilePreferences,
): Promise<ProfilePreferences> {
  const clean = sanitizeProfilePreferences(next);
  const scopeKey = profileScopeKey(scope);
  writeCachedProfilePreferences(scopeKey, clean);

  if (scope?.kind === "account" && isAccountSyncConfigured()) {
    const client = await getSupabaseClient();
    if (client) {
      const { error } = await client.from("user_profiles").upsert(
        {
          account_id: scope.accountId,
          favorite_event: clean.favoriteEvent,
          main_method: clean.mainMethod,
          weekly_target: clean.weeklyTarget,
          bio: clean.bio,
          avatar_path: clean.avatarPath,
          avatar_updated_at: clean.avatarUpdatedAt
            ? new Date(clean.avatarUpdatedAt).toISOString()
            : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "account_id" },
      );
      if (error) {
        throw new Error(error.message);
      }
    }
  }

  notifyProfileChanges();
  return clean;
}

export async function saveCroppedAvatar({
  scope,
  blob,
  dataUrl,
  currentPrefs,
}: {
  scope: AccountScope | null | undefined;
  blob: Blob;
  dataUrl: string;
  currentPrefs: ProfilePreferences;
}): Promise<ProfilePreferences> {
  const scopeKey = profileScopeKey(scope);
  const now = Date.now();
  const ext = blob.type === "image/png" ? "png" : "webp";

  if (scope?.kind !== "account") {
    writeCachedAvatarDataUrl(scopeKey, dataUrl);
    const updated = sanitizeProfilePreferences({
      ...currentPrefs,
      avatarPath: `guest/avatar-${now}.${ext}`,
      avatarUpdatedAt: now,
    });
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

  const newPath = `${scope.accountId}/avatar-${now}.${ext}`;
  const { data: existingList } = await client.storage
    .from("avatars")
    .list(scope.accountId, { limit: 20 });

  const { error: uploadError } = await client.storage
    .from("avatars")
    .upload(newPath, blob, {
      contentType: blob.type || "image/webp",
      upsert: true,
    });
  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const oldPaths = (existingList ?? [])
    .map((o) => (o.name ? `${scope.accountId}/${o.name}` : null))
    .filter((p): p is string => Boolean(p) && p !== newPath);
  if (oldPaths.length > 0) {
    await client.storage.from("avatars").remove(oldPaths).catch(() => {});
  }

  const updated = await saveProfilePreferences(scope, {
    ...currentPrefs,
    avatarPath: newPath,
    avatarUpdatedAt: now,
  });
  writeCachedAvatarDataUrl(scopeKey, dataUrl);
  notifyProfileChanges();
  return updated;
}

export async function removeSavedAvatar({
  scope,
  currentPrefs,
}: {
  scope: AccountScope | null | undefined;
  currentPrefs: ProfilePreferences;
}): Promise<ProfilePreferences> {
  const scopeKey = profileScopeKey(scope);

  if (scope?.kind === "account" && isAccountSyncConfigured()) {
    const client = await getSupabaseClient();
    if (client) {
      const { data: existingList } = await client.storage
        .from("avatars")
        .list(scope.accountId, { limit: 20 });
      const paths = (existingList ?? [])
        .map((o) => (o.name ? `${scope.accountId}/${o.name}` : null))
        .filter((p): p is string => Boolean(p));
      if (paths.length > 0) {
        const { error: rmError } = await client.storage
          .from("avatars")
          .remove(paths);
        if (rmError) throw new Error(rmError.message);
      }
    }
  }

  writeCachedAvatarDataUrl(scopeKey, null);
  const updated = await saveProfilePreferences(scope, {
    ...currentPrefs,
    avatarPath: null,
    avatarUpdatedAt: null,
  });
  notifyProfileChanges();
  return updated;
}
