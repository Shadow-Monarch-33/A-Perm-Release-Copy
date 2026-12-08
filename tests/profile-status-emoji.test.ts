import { describe, expect, it } from "vitest";
import { CUBING_STATUS_EMOJIS, getCubingStatusEmoji, searchCubingStatusEmojis } from "../src/v3/me/cubingStatusEmoji";
import { splitStatusNote } from "../src/v3/me/profileStatusEmoji";

describe("profile status emoji", () => {
  it.each(["🧩", "🚀", "🇮🇳", "👍🏽", "👩🏽‍💻", "1️⃣", "🏳️‍🌈"])("keeps %s intact as a sticker", (emoji) => {
    expect(splitStatusNote(`${emoji} Grinding PLL`)).toEqual({ emoji, message: "Grinding PLL" });
    expect(splitStatusNote(emoji)).toEqual({ emoji, message: "" });
  });

  it.each(["", "Grinding PLL 🎯", "3 day streak", "#1", "🧩time"])("leaves normal text intact: %s", (message) => {
    expect(splitStatusNote(message)).toEqual({ emoji: "", message });
  });
});

describe("custom cubing status emoji", () => {
  it.each(CUBING_STATUS_EMOJIS)("round-trips $label without changing existing status encoding", ({ value, id }) => {
    expect(Array.from(value)).toHaveLength(2);
    expect(splitStatusNote(value)).toEqual({ emoji: value, message: "" });
    expect(splitStatusNote(`${value} Grinding PLL`)).toEqual({ emoji: value, message: "Grinding PLL" });
    expect(getCubingStatusEmoji(value)?.id).toBe(id);
  });

  it("searches labels and aliases without reinterpreting native ice cubes", () => {
    expect(new Set(CUBING_STATUS_EMOJIS.map(({ value }) => value)).size).toBe(CUBING_STATUS_EMOJIS.length);
    expect(getCubingStatusEmoji("🧊")).toBeUndefined();
    expect(searchCubingStatusEmojis(" 3x3 CUBE ").map(({ id }) => id)).toEqual(["333"]);
    expect(searchCubingStatusEmojis("").map(({ id }) => id)).toEqual(["333", "222", "pyraminx", "plus2", "dnf", "ok"]);
    expect(searchCubingStatusEmojis("pyra").map(({ id }) => id)).toEqual(["pyraminx"]);
    expect(searchCubingStatusEmojis("+2").map(({ id }) => id)).toEqual(["plus2"]);
    expect(searchCubingStatusEmojis("DNF").map(({ id }) => id)).toEqual(["dnf"]);
    expect(searchCubingStatusEmojis("OK").map(({ id }) => id)).toEqual(["ok"]);
    expect(searchCubingStatusEmojis("pb")).toEqual([]);
    const archived = "🧊\u{E0105}";
    expect(splitStatusNote(archived).emoji).toBe(archived);
    expect(getCubingStatusEmoji(archived)?.label).toBe("Personal Best");
    expect(searchCubingStatusEmojis("rocket")).toEqual([]);
  });
});
