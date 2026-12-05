export function normalizeLoginIdentifier(value: string): string {
  // Accept the @handle people copy from profiles, but don't alter email addresses.
  return value.trim().replace(/^@(?=[A-Za-z0-9_]+$)/, "");
}
