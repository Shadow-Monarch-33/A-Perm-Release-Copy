import { useCallback, useEffect, useRef, useState } from "react";
import { useOptionalAccount } from "../accounts/AccountProvider";
import {
  listScopedFavorites,
  setScopedFavorite,
} from "../accounts/scopedRepositories";
import type { AccountScope } from "../accounts/types";
import { CMLL_CASE_ALIASES } from "../algorithms/data/roux";

export function normalizeFavoriteCaseId(
  namespace: "native" | "imported",
  caseId: string,
): string {
  if (namespace === "imported") {
    return CMLL_CASE_ALIASES[caseId] ?? caseId;
  }
  return caseId;
}

export function useScopedFavorites(
  namespace: "native" | "imported",
  validIds?: ReadonlySet<string>,
) {
  const account = useOptionalAccount();
  const scope: AccountScope = account?.scope ?? { kind: "guest" };
  const scopeKey =
    scope.kind === "account"
      ? `account:${scope.accountId}:${scope.generation}`
      : "guest";
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  const dataVersion = account?.dataVersion ?? 0;
  const [favorites, setFavorites] = useState<string[]>([]);

  const reload = useCallback(async () => {
    try {
      const items = await listScopedFavorites(
        scopeRef.current,
        namespace,
        validIds,
      );
      setFavorites(
        namespace === "imported"
          ? items.filter(
              (x) => x.startsWith("import-logiqx-") || x.startsWith("cmll-"),
            )
          : items,
      );
    } catch {
      setFavorites([]);
    }
  }, [namespace, validIds]);

  useEffect(() => {
    void reload();
    const onImported = () => void reload();
    window.addEventListener("aperm:data-imported", onImported);
    return () => window.removeEventListener("aperm:data-imported", onImported);
  }, [reload, scopeKey, dataVersion]);

  const toggleFavorite = useCallback(
    async (rawId: string) => {
      const id = normalizeFavoriteCaseId(namespace, rawId);
      const currentlyStarred = favorites.includes(id);
      const nextStarred = !currentlyStarred;
      setFavorites((prev) =>
        nextStarred ? [...new Set([...prev, id])] : prev.filter((x) => x !== id),
      );
      try {
        await setScopedFavorite(scopeRef.current, namespace, id, nextStarred);
        account?.notifyLocalWrite();
      } catch {
        // Reload from store on write failure so UI reflects persisted state
        void reload();
      }
    },
    [account, favorites, namespace, reload],
  );

  return { favorites, toggleFavorite, reload };
}
