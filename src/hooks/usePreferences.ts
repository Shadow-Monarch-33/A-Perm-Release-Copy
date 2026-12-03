import { useEffect, useState } from "react";
import { useOptionalAccount } from "../accounts/AccountProvider";
import { deviceStorageKey } from "../accounts/scopeManager";
import type { AccountScope } from "../accounts/types";
import {
  defaultPreferences,
  normalizePreferences,
  readPreferences,
  preferencesKey,
  type Preferences,
} from "../data/preferences";

function readScopedPreferences(key: string): Preferences {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...defaultPreferences };
    return normalizePreferences(JSON.parse(raw));
  } catch {
    return { ...defaultPreferences };
  }
}

export function usePreferences() {
  const account = useOptionalAccount();
  const scope: AccountScope = account?.scope ?? { kind: "guest" };
  const storageKey = deviceStorageKey(scope, preferencesKey, "preferences");

  const [preferences, setPreferences] = useState<Preferences>(() => {
    try {
      return storageKey === preferencesKey
        ? readPreferences(localStorage)
        : readScopedPreferences(storageKey);
    } catch {
      return { ...defaultPreferences };
    }
  });
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      setPreferences(
        storageKey === preferencesKey
          ? readPreferences(localStorage)
          : readScopedPreferences(storageKey),
      );
      setError("");
    } catch {
      setPreferences({ ...defaultPreferences });
    }
  }, [storageKey]);

  function update(patch: Partial<Omit<Preferences, "version">>) {
    const next = normalizePreferences({ ...preferences, ...patch });
    setPreferences(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setError("");
    } catch {
      setError(
        "Preferences changed for this visit. Your browser could not save them.",
      );
    }
  }

  function reload() {
    try {
      setPreferences(
        storageKey === preferencesKey
          ? readPreferences(localStorage)
          : readScopedPreferences(storageKey),
      );
      setError("");
    } catch {
      // keep current preferences
    }
  }

  return { preferences, update, reload, error };
}
