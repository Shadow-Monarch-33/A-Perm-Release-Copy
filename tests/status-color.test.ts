import { describe, expect, it } from "vitest";
import { STATUS_COLORS, statusColorStyle } from "../src/v3/me/statusColor";

function luminance(hex: string) {
  const c = (i: number) => {
    const n = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(1) + 0.7152 * c(3) + 0.0722 * c(5);
}

describe("status colors", () => {
  it("chooses WCAG AA contrast and both dark and light text across the palette", () => {
    const inks = new Set();
    for (const [id] of STATUS_COLORS) {
      const style = statusColorStyle(id)!;
      const bg = luminance(style.backgroundColor);
      const fg = style.color === "#fff" ? 1 : 0;
      expect((Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05)).toBeGreaterThanOrEqual(4.5);
      inks.add(style.color);
    }
    expect(inks.size).toBe(2);
  });
  it("keeps default theme colors for old, reset, or unrecognized values", () => {
    for (const id of [null, undefined, "", "bad"]) expect(statusColorStyle(id)).toBeUndefined();
  });
});
