import { useState } from "react";
import {
  defaultPreferences,
  normalizePreferences,
  readPreferences,
  preferencesKey,
  type Preferences,
} from "../data/preferences";
export function usePreferences() {
  const [preferences, setPreferences] = useState(() => {
    try {
      return readPreferences(localStorage);
    } catch {
      return { ...defaultPreferences };
    }
  });
  const [error, setError] = useState("");
  function update(patch: Partial<Omit<Preferences, "version">>) {
    const next = normalizePreferences({ ...preferences, ...patch });
    setPreferences(next);
    try {
      localStorage.setItem(preferencesKey, JSON.stringify(next));
      setError("");
    } catch {
      setError(
        "Preferences changed for this visit. Your browser could not save them.",
      );
    }
  }
  function reload() {
    try {
      setPreferences(readPreferences(localStorage));
      setError("");
    } catch {
      // keep current preferences
    }
  }
  return { preferences, update, reload, error };
}
