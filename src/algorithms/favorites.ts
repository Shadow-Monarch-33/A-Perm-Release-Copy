export const favoritesKey = "cubelab-algorithm-favorites";
export function normalizeFavorites(
  value: unknown,
  validIds: ReadonlySet<string>,
): string[] {
  if (!value || typeof value !== "object") return [];
  const record = value as { version?: unknown; caseIds?: unknown };
  if (record.version !== 1 || !Array.isArray(record.caseIds)) return [];
  return [
    ...new Set(
      record.caseIds.filter(
        (id): id is string => typeof id === "string" && validIds.has(id),
      ),
    ),
  ];
}
