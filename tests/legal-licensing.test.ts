import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import LegalPage from "../src/legal/LegalPage";
import { describe, expect, it, vi } from "vitest";
import {
  getLegalConfig,
  getLegalConfigIssues,
  isLegalConfigReady,
  isPlaceholderValue,
  isValidLegalEffectiveDate,
} from "../src/legal/config";

describe("Legal config & GPL-3.0 / provenance hygiene", () => {
  it("flags unconfigured placeholder legal contact fields and passes when real values are provided", () => {
    expect(isPlaceholderValue("")).toBe(true);
    expect(isPlaceholderValue("[OPERATOR_NAME_PENDING]")).toBe(true);
    expect(isPlaceholderValue("test@example.com")).toBe(true);
    expect(isPlaceholderValue("privacy@aperm.app")).toBe(false);

    const unconfigured = getLegalConfig({});
    expect(isLegalConfigReady(unconfigured)).toBe(false);
    expect(getLegalConfigIssues(unconfigured)).toHaveLength(4);

    const configured = getLegalConfig({
      VITE_LEGAL_OPERATOR_NAME: "A Perm Maintainer",
      VITE_LEGAL_PRIVACY_EMAIL: "privacy@aperm.app",
      VITE_LEGAL_ABUSE_EMAIL: "abuse@aperm.app",
      VITE_LEGAL_EFFECTIVE_DATE: "2026-12-01",
    });
    expect(isLegalConfigReady(configured)).toBe(true);
    expect(getLegalConfigIssues(configured)).toEqual([]);
  });

  it("requires a real calendar date for the public beta notice", () => {
    for (const value of ["", "2027-02-29", "2026-04-31", "2026-1-01", "December 16, 2026"]) {
      expect(isValidLegalEffectiveDate(value)).toBe(false);
    }
    expect(isValidLegalEffectiveDate("2028-02-29")).toBe(true);
  });

  it("describes optional accounts, profile sharing, and cloud deletion in the Privacy view", () => {
    const noop = () => undefined;
    const markup = renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(LegalPage, {
        section: "privacy",
        onNavigateSection: noop,
        onBack: noop,
        onOpenSettings: noop,
      }),
    ));
    expect(markup).toContain("Optional Account and Sync");
    expect(markup).toContain("only mutual followers");
    expect(markup).toContain("Delete cloud account");
    expect(markup).not.toMatch(/there are no user accounts|does not create accounts/i);
  });

  it("renders only configured contact addresses as email links and hides raw placeholders", () => {
    const noop = () => undefined;
    const renderContact = () => renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(LegalPage, {
        section: "contact",
        onNavigateSection: noop,
        onBack: noop,
        onOpenSettings: noop,
      }),
    ));
    try {
      vi.stubEnv("VITE_LEGAL_OPERATOR_NAME", "");
      vi.stubEnv("VITE_LEGAL_PRIVACY_EMAIL", "");
      vi.stubEnv("VITE_LEGAL_ABUSE_EMAIL", "");
      vi.stubEnv("VITE_LEGAL_EFFECTIVE_DATE", "");
      expect(renderContact()).not.toMatch(/mailto:|VITE_LEGAL|_PENDING/);
      vi.stubEnv("VITE_LEGAL_OPERATOR_NAME", "Fixture maintainer");
      vi.stubEnv("VITE_LEGAL_PRIVACY_EMAIL", "privacy+fixture@aperm.test");
      vi.stubEnv("VITE_LEGAL_ABUSE_EMAIL", "");
      vi.stubEnv("VITE_LEGAL_EFFECTIVE_DATE", "2026-12-16");
      const configured = renderContact();
      expect(configured).toContain("mailto:privacy%2Bfixture@aperm.test");
      expect(configured).toMatch(/datetime="2026-12-16"/i);
      expect(configured).not.toMatch(/_PENDING|mailto:abuse/);
    } finally {
      vi.unstubAllEnvs();
    }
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
