import { isEventId, type EventId } from "./events";

/**
 * A Perm product-specific exclusive upper time limits (in milliseconds) for
 * Community Highlights & Community Ghost Eligibility.
 *
 * These are internal product thresholds, not official WCA standards.
 * Pending non-stopwatch events (`333fm`, `333mbf`) remain excluded until supported.
 */
export const COMMUNITY_EVENT_THRESHOLDS_MS: Readonly<Record<EventId, number>> = {
  "222": 8_000,
  "333": 25_000,
  "333oh": 45_000,
  "333bf": 180_000,
  "444": 90_000,
  "555": 180_000,
  "666": 300_000,
  "777": 480_000,
  pyram: 10_000,
  skewb: 12_000,
  clock: 15_000,
  sq1: 30_000,
  minx: 150_000,
  fto: 90_000,
  "444bf": 600_000,
  "555bf": 1_200_000,
} as const;

export function getCommunityEventThresholdMs(eventId: unknown): number | null {
  if (!isEventId(eventId)) return null;
  return COMMUNITY_EVENT_THRESHOLDS_MS[eventId];
}

export function isCommunityEligibleEvent(eventId: unknown): eventId is EventId {
  return getCommunityEventThresholdMs(eventId) !== null;
}
