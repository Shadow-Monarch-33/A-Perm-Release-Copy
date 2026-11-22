import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  getLegalConfig,
  getLegalConfigIssues,
  isLegalConfigReady,
  isPlaceholderValue,
} from "../src/legal/config";

describe("Legal config & GPL-3.0 / provenance hygiene", () => {
  it("flags unconfigured placeholder legal contact fields and passes when real values are provided", () => {
    expect(isPlaceholderValue("")).toBe(true);
    expect(isPlaceholderValue("[OPERATOR_NAME_PENDING]")).toBe(true);
    expect(isPlaceholderValue("test@example.com")).toBe(true);
    expect(isPlaceholderValue("privacy@aperm.app")).toBe(false);

    const unconfigured = getLegalConfig({});
    expect(isLegalConfigReady(unconfigured)).toBe(false);
    expect(getLegalConfigIssues(unconfigured)).toHaveLength(3);

    const configured = getLegalConfig({
      VITE_LEGAL_OPERATOR_NAME: "A Perm Maintainer",
      VITE_LEGAL_PRIVACY_EMAIL: "privacy@aperm.app",
      VITE_LEGAL_ABUSE_EMAIL: "abuse@aperm.app",
      VITE_LEGAL_EFFECTIVE_DATE: "2026-12-01",
    });
    expect(configured.governingJurisdiction).toBe("India");
    expect(isLegalConfigReady(configured)).toBe(true);
    expect(getLegalConfigIssues(configured)).toEqual([]);
  });

  it("ships clean algorithm provenance without local work/bulk paths and maintains updated THIRD_PARTY_NOTICES.txt", () => {
    for (const family of ["f2l", "cmll", "coll", "oll", "pll"]) {
      const content = readFileSync(`public/algorithms/${family}-v1.json`, "utf8");
      expect(content).not.toContain("work/bulk/");
    }

    const notices = readFileSync("public/THIRD_PARTY_NOTICES.txt", "utf8");
    expect(notices).toContain("A Perm");
    expect(notices).toContain("React Router");
    expect(notices).toContain("Logiqx/cubing-algs");
    expect(notices).toContain("GPL-3.0-only");
    expect(notices).toContain("LICENSE-Logiqx.txt");
  });
});
