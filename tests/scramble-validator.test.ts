import { describe, expect, it } from "vitest";
import { randomScrambleForEvent } from "cubing/scramble";
import { COMMUNITY_EVENT_THRESHOLDS_MS } from "../src/core/communityThresholds";
import type { EventId } from "../src/core/events";
import { validateEventScramble } from "../worker/src/scrambleValidator";

const TIMED_EVENTS = Object.keys(COMMUNITY_EVENT_THRESHOLDS_MS) as EventId[];

describe("Event-specific scramble validator", () => {
  it(
    "accepts real generated scrambles across all 16 timed events including FTO",
    async () => {
      for (const eventId of TIMED_EVENTS) {
        const sampleCount =
          eventId === "444" ||
          eventId === "444bf" ||
          eventId === "fto" ||
          eventId === "sq1"
            ? 2
            : 3;
        for (let i = 0; i < sampleCount; i++) {
          const scramble = (await randomScrambleForEvent(eventId)).toString();
          const res = validateEventScramble(eventId, scramble);
          expect(res, `Failed for ${eventId}: ${scramble}`).toMatchObject({
            ok: true,
          });
        }
      }
    },
    20_000,
  );

  it("rejects spam prose, URLs, HTML, wrong-event notation, and out-of-range Square-1 twists", () => {
    expect(validateEventScramble("333", "")).toMatchObject({ ok: false });
    expect(validateEventScramble("333", "hello world")).toMatchObject({ ok: false });
    expect(validateEventScramble("333", "https://spam.example")).toMatchObject({ ok: false });
    expect(validateEventScramble("333", "<script>alert(1)</script>")).toMatchObject({ ok: false });
    expect(validateEventScramble("333", "R U R' U' extra")).toMatchObject({ ok: false });
    expect(validateEventScramble("333", "R")).toMatchObject({ ok: false }); // < 2 moves

    // Wrong event notation rejected cleanly
    expect(validateEventScramble("333", "BR BL'")).toMatchObject({ ok: false });
    expect(validateEventScramble("clock", "R U R' U'")).toMatchObject({ ok: false });
    expect(validateEventScramble("minx", "R U R' U'")).toMatchObject({ ok: false });
    expect(validateEventScramble("sq1", "R U R' U'")).toMatchObject({ ok: false });
    expect(validateEventScramble("sq1", "(99, 0) / (0, 0)")).toMatchObject({ ok: false });
    expect(validateEventScramble("sq1", "(1,2) / (-3,4) /")).toMatchObject({ ok: false });
    expect(validateEventScramble("sq1", "(0,2) / (-3,0) /")).toMatchObject({ ok: true });
    expect(validateEventScramble("fto", "U R F L BL' BR' D'")).toMatchObject({ ok: true });
  });
});
