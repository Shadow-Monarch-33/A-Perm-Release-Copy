import { describe, expect, it } from "vitest";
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
