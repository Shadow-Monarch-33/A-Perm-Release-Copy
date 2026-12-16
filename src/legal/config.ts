export const LEGAL_PLACEHOLDERS = {
  operatorName: "[OPERATOR_NAME_PENDING]",
  privacyEmail: "[PRIVACY_EMAIL_PENDING]",
  abuseEmail: "[ABUSE_EMAIL_PENDING]",
} as const;

export interface LegalConfig {
  brandName: "A Perm";
  operatorName: string;
  privacyEmail: string;
  abuseEmail: string;
  governingJurisdiction: "India";
  effectiveDate: string;
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/PENDING|PLACEHOLDER|TODO|EXAMPLE\.COM/i.test(trimmed)) return true;
  if (/^\[.*\]$/.test(trimmed)) return true;
  return false;
}

export function isValidContactEmail(value: string): boolean {
  return !isPlaceholderValue(value) && SIMPLE_EMAIL_PATTERN.test(value.trim());
}

export function isValidLegalEffectiveDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getLegalConfig(
  env: Record<string, string | undefined> = import.meta.env as Record<
    string,
    string | undefined
  >,
): LegalConfig {
  const operatorName =
    env.VITE_LEGAL_OPERATOR_NAME?.trim() || LEGAL_PLACEHOLDERS.operatorName;
  const privacyEmail =
    env.VITE_LEGAL_PRIVACY_EMAIL?.trim() || LEGAL_PLACEHOLDERS.privacyEmail;
  const abuseEmail =
    env.VITE_LEGAL_ABUSE_EMAIL?.trim() || LEGAL_PLACEHOLDERS.abuseEmail;
  const effectiveDate =
    env.VITE_LEGAL_EFFECTIVE_DATE?.trim() || "Public Beta Draft (Pending Launch Configuration)";

  return {
    brandName: "A Perm",
    operatorName,
    privacyEmail,
    abuseEmail,
    governingJurisdiction: "India",
    effectiveDate,
  };
}

export function getLegalConfigIssues(cfg: LegalConfig): string[] {
  const issues: string[] = [];
  if (isPlaceholderValue(cfg.operatorName)) {
    issues.push("VITE_LEGAL_OPERATOR_NAME is missing or still a placeholder.");
  }
  if (!isValidContactEmail(cfg.privacyEmail)) {
    issues.push("VITE_LEGAL_PRIVACY_EMAIL is missing, placeholder, or invalid email.");
  }
  if (!isValidContactEmail(cfg.abuseEmail)) {
    issues.push("VITE_LEGAL_ABUSE_EMAIL is missing, placeholder, or invalid email.");
  }
  if (!isValidLegalEffectiveDate(cfg.effectiveDate)) {
    issues.push("VITE_LEGAL_EFFECTIVE_DATE must be a valid date in YYYY-MM-DD format.");
  }
  return issues;
}

export function isLegalConfigReady(cfg: LegalConfig = getLegalConfig()): boolean {
  return getLegalConfigIssues(cfg).length === 0;
}
