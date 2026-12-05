import { describe, expect, it } from "vitest";
import { noticeDay } from "../src/v3/social/inboxTime";

describe("notification day groups", () => {
  it("uses the viewer’s midnight rather than a 24-hour rolling window", () => {
    const now = +new Date(2026, 11, 5, 0, 1);
    expect(noticeDay(new Date(2026, 11, 4, 23, 59).toISOString(), now)).toBe("Yesterday");
    expect(noticeDay(new Date(2026, 11, 5, 0, 0).toISOString(), now)).toBe("Today");
  });
  it("crosses the year boundary without misclassifying older notifications", () => {
    const now = +new Date(2027, 0, 1, 10, 30);
    expect(noticeDay(new Date(2026, 11, 31, 1).toISOString(), now)).toBe("Yesterday");
    expect(noticeDay(new Date(2026, 11, 30, 23, 59).toISOString(), now)).toBe("Earlier");
  });
});
