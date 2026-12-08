// Keep each assigned selector stable: saved notes use the ice-cube grapheme
// plus this selector. Older clients show the base ice cube instead of a code.
export const CUBING_STATUS_EMOJIS = [
  { value: "🧊\u{E0100}", id: "333", label: "3×3 Cube", keywords: "3x3 rubik speedcube" },
  { value: "🧊\u{E0101}", id: "222", label: "2×2 Cube", keywords: "2x2 pocket cube" },
  { value: "🧊\u{E0107}", id: "pyraminx", label: "Pyraminx", keywords: "pyra pyr pyramid tetrahedron" },
  { value: "🧊\u{E0108}", id: "plus2", label: "+2", keywords: "plus two penalty yellow" },
  { value: "🧊\u{E0109}", id: "dnf", label: "DNF", keywords: "did not finish red" },
  { value: "🧊\u{E010A}", id: "ok", label: "OK", keywords: "valid clean solve blue" },
] as const;

// Archived stickers still render in existing notes, but never appear in the picker.
const ARCHIVED_CUBING_STATUS_EMOJIS = [
  { value: "🧊\u{E0102}", id: "444", label: "4×4 Cube", keywords: "4x4 revenge big cube" },
  { value: "🧊\u{E0103}", id: "checker", label: "Checkerboard Cube", keywords: "pattern checkerboard" },
  { value: "🧊\u{E0104}", id: "timer", label: "Solve Timer", keywords: "stopwatch speed timing" },
  { value: "🧊\u{E0105}", id: "pb", label: "Personal Best", keywords: "pb medal record" },
  { value: "🧊\u{E0106}", id: "alg", label: "Algorithm", keywords: "alg practice arrows pll oll f2l" },
] as const;

export function getCubingStatusEmoji(value: string) {
  return [...CUBING_STATUS_EMOJIS, ...ARCHIVED_CUBING_STATUS_EMOJIS].find((item) => item.value === value);
}

export function searchCubingStatusEmojis(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return CUBING_STATUS_EMOJIS.filter(({ label, keywords }) =>
    words.every((word) => `${label} ${keywords}`.toLowerCase().includes(word)),
  );
}
