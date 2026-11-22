export const HANDLE_ADJECTIVES = [
  "Swift",
  "Steady",
  "Calm",
  "Crisp",
  "Brisk",
  "Nimble",
  "Bright",
  "Smooth",
  "Sharp",
  "Quick",
  "Clean",
  "Keen",
  "Fluent",
  "Alert",
  "Focus",
  "Agile",
  "Deft",
  "Clear",
  "Cool",
  "Pure",
  "Rapid",
  "Lively",
  "Exact",
  "Prime",
] as const;

export const HANDLE_NOUNS = [
  "Cuber",
  "Turner",
  "Solver",
  "Twister",
  "Lookahead",
  "Cross",
  "Edge",
  "Corner",
  "Slice",
  "Block",
  "Pair",
  "Perm",
  "Layer",
  "Trigger",
  "Flick",
  "Pivot",
  "Axis",
  "Center",
  "Orbit",
  "Timer",
  "Cycle",
  "Parity",
  "Roux",
  "Method",
] as const;

const HANDLE_PATTERN = new RegExp(
  `^(?:${HANDLE_ADJECTIVES.join("|")})(?:${HANDLE_NOUNS.join("|")})\\d{3}$`,
);

function randomUint(maxExclusive: number): number {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function generateCubingHandle(): string {
  const adj = HANDLE_ADJECTIVES[randomUint(HANDLE_ADJECTIVES.length)];
  const noun = HANDLE_NOUNS[randomUint(HANDLE_NOUNS.length)];
  const num = String(randomUint(1000)).padStart(3, "0");
  return `${adj}${noun}${num}`;
}

export function isValidCubingHandle(value: unknown): value is string {
  return typeof value === "string" && HANDLE_PATTERN.test(value);
}

export function resolveCommunityHandle(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (isValidCubingHandle(trimmed)) return trimmed;
  }
  return generateCubingHandle();
}
