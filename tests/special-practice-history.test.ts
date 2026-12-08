import { describe, expect, it } from "vitest";
import { readSpecialHistory, saveSpecialAttempt, specialResult, SPECIAL_PRACTICE_STORAGE_KEY } from "../src/v3/solve/special/specialHistory";

function localFixture() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
}

describe("local special-event practice history", () => {
  it("persists both event types without overwriting ordinary timer preferences", () => {
    const storage = localFixture();
    storage.setItem("cubelab-preferences", "{}");
    const fmc = saveSpecialAttempt({ eventId: "333fm", outcome: "ok", durationMs: 60000, scrambles: ["R"], moves: 25 }, storage);
    const multi = saveSpecialAttempt({ eventId: "333mbf", outcome: "ok", durationMs: 130000, scrambles: ["R", "F", "U"], attempted: 3, solved: 2, points: 1 }, storage);
    expect(readSpecialHistory(storage)).toEqual(multi);
    expect(multi.map(specialResult)).toEqual(["2/3 in 2:10", "25 moves"]);
    expect(multi[1]?.id).toBe(fmc[0]?.id);
    expect(storage.getItem("cubelab-preferences")).toBe("{}");
  });

  it("does not replace unreadable history", () => {
    const storage = localFixture();
    storage.setItem(SPECIAL_PRACTICE_STORAGE_KEY, "broken data");
    expect(() => saveSpecialAttempt({ eventId: "333fm", outcome: "dnf", durationMs: 0, scrambles: ["R"] }, storage)).toThrow();
    expect(storage.getItem(SPECIAL_PRACTICE_STORAGE_KEY)).toBe("broken data");
  });
});
