export const STATUS_COLORS = [
  ["mint", "Mint", "#a8e1c6"],
  ["lavender", "Lavender", "#d3c6f1"],
  ["sand", "Sand", "#f5db9a"],
  ["rose", "Rose", "#f1bbc6"],
  ["ink", "Ink", "#303746"],
] as const;

export function statusColorStyle(id: string | null | undefined) {
  const color = STATUS_COLORS.find(([name]) => name === id)?.[2];
  if (!color) return undefined;
  const rgb = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255);
  const linear = rgb.map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = linear[0]! * 0.2126 + linear[1]! * 0.7152 + linear[2]! * 0.0722;
  return { backgroundColor: color, color: (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "#000" : "#fff" };
}
