import type { AlgorithmCase } from "./types";
export function matchesCase(
  entry: AlgorithmCase,
  query: string,
  methodContext = "",
) {
  const q = query.trim().toLowerCase();
  const number = /^(?:oll\s*)?(\d+)$/.exec(q);
  if (number)
    return entry.familyId === "oll" && entry.number === Number(number[1]);
  if (q === "sune" || q === "antisune")
    return entry.familyId === "oll" && entry.nickname?.toLowerCase() === q;
  return [
    entry.name,
    entry.familyId,
    entry.subgroup,
    entry.classification,
    entry.familyId === "oll" ? entry.nickname : "",
    methodContext,
  ]
    .join(" ")
    .toLowerCase()
    .includes(q);
}
export function sortCases(cases: AlgorithmCase[], sort: "number" | "group") {
  return [...cases].sort((a, b) => {
    if (sort === "group") {
      const group = a.subgroup.localeCompare(b.subgroup, "en");
      if (group) return group;
    }
    return a.familyId === "oll" && b.familyId === "oll"
      ? a.number - b.number
      : 0;
  });
}
