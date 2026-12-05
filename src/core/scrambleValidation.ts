import { isCommunityEligibleEvent } from "./communityThresholds";
import type { EventId } from "./events";

/**
 * Event-specific scramble notation validator for all 16 timed events.
 * FTO is validated against its own notation
 * rather than WCA competition specifications.
 */

export type ScrambleValidationResult =
  | { ok: true; scramble: string }
  | { ok: false; message: string };

interface TokenRule {
  pattern: RegExp;
  minTokens: number;
  maxTokens: number;
  preserveNewlines?: boolean;
}

const CUBE_3X3_OUTER = /^[UDLRFB](?:'|2)?$/;
const CUBE_2X2 = /^[URFDLB](?:'|2)?$/;
const CUBE_3X3_BLD = /^(?:[UDLRFB]w?|[xyz])(?:'|2)?$/;
const CUBE_4X4 = /^(?:[UDLRFB]w?|2[UDLRFB]w)(?:'|2)?$/;
const CUBE_4X4_BLD = /^(?:[UDLRFB]w?|2[UDLRFB]w|[xyz])(?:'|2)?$/;
const CUBE_5X5 = /^(?:[UDLRFB]w?|[23][UDLRFB]w)(?:'|2)?$/;
const CUBE_5X5_BLD = /^(?:[UDLRFB]w?|[23][UDLRFB]w|[xyz])(?:'|2)?$/;
const CUBE_BIG = /^(?:[UDLRFB]w?|[234][UDLRFB]w)(?:'|2)?$/;
const PYRAMINX_TOKEN = /^(?:[ULRB]|[ulrb])'?$/;
const SKEWB_TOKEN = /^[ULRB]'?$/;
const MEGAMINX_TOKEN = /^(?:R\+\+|R--|D\+\+|D--|U'?)$/;
const CLOCK_TOKEN = /^(?:(?:UR|DR|DL|UL|U|R|D|L|ALL)[0-6][+-]|y2|UR|DR|DL|UL)$/;
const FTO_TOKEN = /^(?:U|D|L|R|F|B|BL|BR)'?$/;

const EVENT_TOKEN_RULES: Readonly<Record<Exclude<EventId, "sq1">, TokenRule>> = {
  "222": { pattern: CUBE_2X2, minTokens: 2, maxTokens: 30 },
  "333": { pattern: CUBE_3X3_OUTER, minTokens: 2, maxTokens: 60 },
  "333oh": { pattern: CUBE_3X3_OUTER, minTokens: 2, maxTokens: 60 },
  "333bf": { pattern: CUBE_3X3_BLD, minTokens: 2, maxTokens: 60 },
  "444": { pattern: CUBE_4X4, minTokens: 2, maxTokens: 100 },
  "444bf": { pattern: CUBE_4X4_BLD, minTokens: 2, maxTokens: 100 },
  "555": { pattern: CUBE_5X5, minTokens: 2, maxTokens: 130 },
  "555bf": { pattern: CUBE_5X5_BLD, minTokens: 2, maxTokens: 130 },
  "666": { pattern: CUBE_BIG, minTokens: 2, maxTokens: 160 },
  "777": { pattern: CUBE_BIG, minTokens: 2, maxTokens: 160 },
  pyram: { pattern: PYRAMINX_TOKEN, minTokens: 2, maxTokens: 30 },
  skewb: { pattern: SKEWB_TOKEN, minTokens: 2, maxTokens: 30 },
  minx: { pattern: MEGAMINX_TOKEN, minTokens: 2, maxTokens: 120, preserveNewlines: true },
  clock: { pattern: CLOCK_TOKEN, minTokens: 2, maxTokens: 40 },
  fto: { pattern: FTO_TOKEN, minTokens: 2, maxTokens: 60 },
};

function sanitizeScrambleText(raw: string, preserveNewlines: boolean): string {
  if (preserveNewlines) {
    return raw
      .replace(/\r\n?/g, "\n")
      // eslint-disable-next-line no-control-regex -- Remove pasted control characters, retaining LF.
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ")
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter((line) => line.length > 0)
      .join("\n")
      .trim();
  }
  // eslint-disable-next-line no-control-regex -- Scramble tokens cannot contain control characters.
  return raw.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();
}

function validateSquare1Scramble(cleaned: string): ScrambleValidationResult {
  const tokenRegex = /\(\s*(-?\d{1,2})\s*,\s*(-?\d{1,2})\s*\)|\//g;
  const remainder = cleaned.replace(tokenRegex, "").trim();
  if (remainder.length > 0) {
    return {
      ok: false,
      message: "Square-1 scramble contains unsupported notation.",
    };
  }
  const matches = [...cleaned.matchAll(tokenRegex)];
  if (matches.length < 2 || matches.length > 80) {
    return {
      ok: false,
      message: "Square-1 scramble must contain 2 to 80 twist or slash tokens.",
    };
  }
  for (const m of matches) {
    if (m[1] !== undefined && m[2] !== undefined) {
      const top = Number(m[1]);
      const bottom = Number(m[2]);
      if (
        !Number.isInteger(top) ||
        !Number.isInteger(bottom) ||
        top < -5 ||
        top > 6 ||
        bottom < -5 ||
        bottom > 6
      ) {
        return {
          ok: false,
          message: "Square-1 twist amounts must be between -5 and 6.",
        };
      }
    }
  }
  return { ok: true, scramble: cleaned };
}

export function validateEventScramble(
  eventId: unknown,
  rawScramble: unknown,
): ScrambleValidationResult {
  if (!isCommunityEligibleEvent(eventId)) {
    return { ok: false, message: "Unsupported puzzle event." };
  }
  if (typeof rawScramble !== "string") {
    return { ok: false, message: "Scramble is required." };
  }

  const preserveNewlines = eventId === "minx";
  const scramble = sanitizeScrambleText(rawScramble, preserveNewlines);
  if (scramble.length === 0 || scramble.length > 1000) {
    return { ok: false, message: "Scramble must be 1 to 1000 characters." };
  }

  if (eventId === "sq1") {
    return validateSquare1Scramble(scramble);
  }

  const rule = EVENT_TOKEN_RULES[eventId];
  const tokens = scramble.split(/\s+/).filter(Boolean);
  if (tokens.length < rule.minTokens || tokens.length > rule.maxTokens) {
    return {
      ok: false,
      message: `Scramble for ${eventId} must contain ${rule.minTokens} to ${rule.maxTokens} valid moves.`,
    };
  }
  for (const tok of tokens) {
    if (!rule.pattern.test(tok)) {
      return {
        ok: false,
        message: `Unsupported move token "${tok}" for event ${eventId}.`,
      };
    }
  }
  return { ok: true, scramble };
}
