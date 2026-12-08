import { describe, it, expect, beforeEach } from "vitest";
import { WCA_SCRAMBLE_AUDIT, getWcaScrambleAudit } from "../src/core/wcaScrambleAudit";
import { PUZZLES } from "../src/core/events";
import {
  parseOfficialScrambles,
  setOfficialScrambleQueue,
  clearOfficialScrambleQueue,
  peekOfficialScramble,
  consumeOfficialScramble,
  getOfficialScrambleQueue,
  sanitizeScrambleLine,
  validateScrambleForEvent,
} from "../src/core/officialScrambleImport";

describe("WCA Scramble Audit & Compliance", () => {
  it("provides comprehensive scramble audit data for all supported events and records FTO’s announced WCA debut", () => {
    for (const puzzle of PUZZLES) {
      const eid = puzzle.id;
      const audit = getWcaScrambleAudit(eid);
      expect(audit).toBeDefined();
      expect(audit.eventId).toBe(eid);
      expect(audit.name).toBeTruthy();
      if (puzzle.officialWca) {
        expect(audit.wcaRegulation).toMatch(/Regulation|Article 4/);
        expect(audit.officialGenerator).toContain("TNoodle");
      } else if (puzzle.wcaDebut) {
        expect(audit.wcaRegulation).toBe("WCA competitions from January 2, 2027");
        expect(audit.complianceNotes).toMatch(/practice/);
      } else {
        expect(audit.wcaRegulation).toBe("Unofficial (Non-WCA)");
      }
      expect(["random-state", "random-moves"]).toContain(audit.scrambleType);
      expect(audit.notation).toBeTruthy();
      expect(audit.clientGenerator).toContain("cubing.js");
      expect(audit.complianceNotes).toBeTruthy();
    }
  });

  it("accurately specifies move counts and minimum distance thresholds", () => {
    expect(WCA_SCRAMBLE_AUDIT["222"].minSolutionLength).toBe(4);
    expect(WCA_SCRAMBLE_AUDIT["333"].minSolutionLength).toBe(2);
    expect(WCA_SCRAMBLE_AUDIT["555"].moveCount).toBe(60);
    expect(WCA_SCRAMBLE_AUDIT["666"].moveCount).toBe(80);
    expect(WCA_SCRAMBLE_AUDIT["777"].moveCount).toBe(100);
    expect(WCA_SCRAMBLE_AUDIT["pyram"].minSolutionLength).toBe(6);
    expect(WCA_SCRAMBLE_AUDIT["skewb"].minSolutionLength).toBe(7);
    expect(WCA_SCRAMBLE_AUDIT["minx"].moveCount).toBe(70);
    expect(WCA_SCRAMBLE_AUDIT["sq1"].minSolutionLength).toBe(11);
  });
});

describe("Official Scramble Importer", () => {
  beforeEach(() => {
    clearOfficialScrambleQueue();
  });

  it("sanitizes scramble lines stripping line numbers and prefixes", () => {
    expect(sanitizeScrambleLine("1. R U R' U'")).toBe("R U R' U'");
    expect(sanitizeScrambleLine("A1) F2 D2 B2")).toBe("F2 D2 B2");
    expect(sanitizeScrambleLine("Scramble 4: U' R U")).toBe("U' R U");
    expect(sanitizeScrambleLine("   D2 L2  ")).toBe("D2 L2");
  });

  it("validates event-specific notation rules", () => {
    expect(validateScrambleForEvent("R U R' U' F2", "333")).toBe(true);
    expect(validateScrambleForEvent("R U' F2", "222")).toBe(true);
    expect(validateScrambleForEvent("Rw2 Fw' U2", "444")).toBe(true);
    expect(validateScrambleForEvent("R++ D-- R-- D++ U'", "minx")).toBe(true);
    expect(validateScrambleForEvent("/ (3, 0) / (-3, 0) /", "sq1")).toBe(true);
    expect(validateScrambleForEvent("/ (1, 0) / (-3, 0) /", "sq1")).toBe(false);
    expect(validateScrambleForEvent("UR1+ DR2- DL3+ UL4- U1+ ALL2- y2", "clock")).toBe(true);
  });

  it("parses official TNoodle JSON export correctly", () => {
    const tnoodleJson = JSON.stringify({
      competitionName: "World Cube Championship 2026",
      version: "TNoodle-WCA-1.2.0",
      eventId: "333",
      scrambles: [
        "R U R' U' F2 D2 L2 B2",
        "D2 F2 L2 U2 B2 R2 F2",
        "B2 R2 D2 F2 L2 U2 B2",
      ],
    });

    const result = parseOfficialScrambles(tnoodleJson, "333");
    expect(result.success).toBe(true);
    expect(result.scrambles.length).toBe(3);
    expect(result.provenance.source).toBe("official-tnoodle");
    expect(result.provenance.competitionName).toBe("World Cube Championship 2026");
    expect(result.provenance.program).toBe("TNoodle-WCA-1.2.0");
  });

  it("parses plain-text scramble sheets with comments", () => {
    const textSheet = `
# TNoodle-WCA Official Scrambles - 3x3x3
# Competition: National Championship
1. R U R' U' F2 D2 L2
2. D2 F2 L2 U2 B2 R2
3. B2 R2 D2 F2 L2 U2
    `;

    const result = parseOfficialScrambles(textSheet, "333");
    expect(result.success).toBe(true);
    expect(result.scrambles.length).toBe(3);
    expect(result.scrambles[0]).toBe("R U R' U' F2 D2 L2");
    expect(result.provenance.competitionName).toContain("National Championship");
  });

  it("handles empty or invalid inputs gracefully", () => {
    const emptyResult = parseOfficialScrambles("", "333");
    expect(emptyResult.success).toBe(false);
    expect(emptyResult.error).toBeTruthy();

    const invalidResult = parseOfficialScrambles("INVALID SYNTAX !@#$", "333");
    expect(invalidResult.success).toBe(false);
  });

  it("manages sequential consumption from the official scramble queue", () => {
    const scrambles = ["R U R'", "F2 D2", "B2 L2"];
    setOfficialScrambleQueue("333", scrambles, {
      source: "official-tnoodle",
      program: "TNoodle-WCA",
      importedAt: Date.now(),
    });

    const q = getOfficialScrambleQueue("333");
    expect(q).not.toBeNull();
    expect(q?.currentIndex).toBe(0);

    expect(peekOfficialScramble("333")).toBe("R U R'");
    expect(consumeOfficialScramble("333")).toBe("R U R'");

    expect(peekOfficialScramble("333")).toBe("F2 D2");
    expect(consumeOfficialScramble("333")).toBe("F2 D2");

    expect(consumeOfficialScramble("333")).toBe("B2 L2");
    expect(peekOfficialScramble("333")).toBeNull();
    expect(consumeOfficialScramble("333")).toBeNull();

    clearOfficialScrambleQueue("333");
    expect(getOfficialScrambleQueue("333")).toBeNull();
  });
});

it("preserves opening Clock and Megaminx moves and rejects malformed imported notation", () => {
  expect(sanitizeScrambleLine("U1- R1+")).toBe("U1- R1+");
  expect(sanitizeScrambleLine("UR1- DR1+")).toBe("UR1- DR1+");
  expect(sanitizeScrambleLine("R-- D++")).toBe("R-- D++");
  for (const [event, input] of [
    ["clock", "UR1- nonsense"],
    ["sq1", "(99, 0) /"],
    ["minx", "R-- D++ nonsense"],
    ["333oh", "this is not a scramble"],
    ["333bf", "Rw omg"],
    ["fto", "U BL nonsense"],
  ] as const) expect(validateScrambleForEvent(input, event)).toBe(false);
  const result = parseOfficialScrambles("# TNoodle event: 333bf\nR U Fw' Dw", "333");
  expect(result).toMatchObject({ success: true, eventId: "333bf", scrambles: ["R U Fw' Dw"] });
});

it("imports seven wrapped Megaminx rows as one scramble and does not queue a partial cube state", () => {
  const row = "R-- D++ R++ D-- R-- D++ R-- D-- R++ D++ U'";
  const minx = Array(7).fill(row).join("\n");
  expect(parseOfficialScrambles(minx, "minx")).toMatchObject({ success: true, scrambles: [minx] });
  expect(parseOfficialScrambles(Array(6).fill(row).join("\n"), "minx").success).toBe(false);
});

it("only accepts numerical cube layer widths attached to a wide move", () => {
  expect(validateScrambleForEvent("2R U2", "444")).toBe(false);
  expect(validateScrambleForEvent("2Rw U2", "444")).toBe(true);
  expect(validateScrambleForEvent("3Rw U2", "444")).toBe(false);
  expect(validateScrambleForEvent("3Uw2 x", "555bf")).toBe(true);
  expect(validateScrambleForEvent("4U U2", "777")).toBe(false);
});
