import type { EventId } from "./events";
import { getPuzzle, PUZZLES } from "./events";
import { validateEventScramble } from "./scrambleValidation";

export interface ScrambleProvenance {
  source: "official-tnoodle" | "text-sheet" | "custom-import";
  program: string;
  competitionName?: string;
  round?: string;
  importedAt: number;
}

export interface ImportedScrambleSet {
  eventId: EventId;
  scrambles: string[];
  currentIndex: number;
  provenance: ScrambleProvenance;
}

// In-memory registry of imported official scrambles by event
const importedQueues = new Map<EventId, ImportedScrambleSet>();

// Listeners for queue updates
type QueueListener = (eventId: EventId, state: ImportedScrambleSet | null) => void;
const listeners = new Set<QueueListener>();

export function subscribeToOfficialScrambleQueue(fn: QueueListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function notify(eventId: EventId) {
  const state = importedQueues.get(eventId) ?? null;
  listeners.forEach((l) => l(eventId, state));
}

/**
 * Clean a scramble string: strip leading numbers like "1. ", "A1. ", trim whitespace.
 */
export function sanitizeScrambleLine(line: string): string {
  let cleaned = line.trim();
  // Strip numbering e.g. "1.", "1)", "Scramble 1:", "A1."
  cleaned = cleaned.replace(/^(?:scramble\s+)?(?:[a-z]?\d+\s*[.):]|\d+\s*-(?=\s))\s*/i, "").trim();
  return cleaned;
}

/**
 * Validates whether a scramble string matches the expected syntax of the puzzle.
 */
export function validateScrambleForEvent(scramble: string, eventId: EventId): boolean {
  return validateEventScramble(eventId, scramble).ok;
}

export interface ParseResult {
  success: boolean;
  eventId: EventId;
  scrambles: string[];
  provenance: ScrambleProvenance;
  error?: string;
}

/**
 * Parse TNoodle JSON or plain-text scramble sheet.
 */
export function parseOfficialScrambles(
  raw: string,
  targetEvent: EventId = "333",
): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      success: false,
      eventId: targetEvent,
      scrambles: [],
      provenance: {
        source: "custom-import",
        program: "Unknown",
        importedAt: Date.now(),
      },
      error: "Input is empty.",
    };
  }

  // 1. Try parsing JSON
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);

      // Format A: Standard TNoodle competition export object
      if (typeof parsed === "object" && parsed !== null) {
        const obj = parsed as Record<string, unknown>;
        const competitionName = (obj.competitionName || obj.competition || obj.compName) as string | undefined;
        const program = (obj.version || obj.program || "TNoodle-WCA") as string;
        let detectedEvent: EventId = targetEvent;

        // Check if event is defined
        if (typeof obj.eventId === "string") {
          try {
            getPuzzle(obj.eventId as EventId);
            detectedEvent = obj.eventId as EventId;
          } catch {
            // keep targetEvent
          }
        }

        let rawScrambles: string[] = [];

        if (Array.isArray(obj.scrambles)) {
          // Could be array of strings or array of round/event objects
          if (typeof obj.scrambles[0] === "string") {
            rawScrambles = obj.scrambles as string[];
          } else if (typeof obj.scrambles[0] === "object") {
            // Find object matching targetEvent or take first
            interface ScrambleObject {
              eventId?: string;
              scrambles?: string[];
            }
            const items = obj.scrambles as ScrambleObject[];
            const matched = items.find(
              (s) => s.eventId === targetEvent,
            ) || items[0];
            if (matched && Array.isArray(matched.scrambles)) {
              if (matched.eventId) detectedEvent = matched.eventId as EventId;
              rawScrambles = matched.scrambles;
            }
          }
        } else if (Array.isArray((obj.wcif as Record<string, unknown> | undefined)?.events)) {
          // WCIF format
          interface WcifEvent {
            id: EventId;
            rounds?: Array<{
              scrambleSets?: Array<{ scrambles?: string[] }>;
            }>;
          }
          const wcifEvents = (obj.wcif as { events: WcifEvent[] }).events;
          const eventObj = wcifEvents.find(
            (e) => e.id === targetEvent,
          ) || wcifEvents[0];
          if (eventObj) {
            detectedEvent = eventObj.id;
            for (const round of eventObj.rounds || []) {
              for (const scrambleSet of round.scrambleSets || []) {
                if (Array.isArray(scrambleSet.scrambles)) {
                  rawScrambles.push(...scrambleSet.scrambles);
                }
              }
            }
          }
        }

        const validScrambles = rawScrambles
          .map(sanitizeScrambleLine)
          .filter((s) => s.length > 0 && validateScrambleForEvent(s, detectedEvent));

        if (validScrambles.length > 0) {
          return {
            success: true,
            eventId: detectedEvent,
            scrambles: validScrambles,
            provenance: {
              source: "official-tnoodle",
              program,
              competitionName,
              importedAt: Date.now(),
            },
          };
        }
      }
    } catch {
      // JSON parse failed, fallback to text parsing
    }
  }

  // 2. Parse plain text line by line
  const lines = trimmed.split(/\r?\n/);
  const collected: string[] = [];
  let detectedEvent: EventId = targetEvent;
  let competitionName: string | undefined;
  let program = "TNoodle-WCA (Text Import)";

  let minxRows: string[] = [];
  for (const line of lines) {
    const l = line.trim();
    if (!l) continue;

    // Check for comment headers
    if (l.startsWith("#") || l.startsWith("//")) {
      const lower = l.toLowerCase();
      if (lower.includes("tnoodle")) {
        program = l.replace(/^[#/]+\s*/, "");
      }
      if (lower.includes("competition") || lower.includes("championship")) {
        competitionName = l.replace(/^[#/]+\s*/, "");
      }
      // Use complete codes: a 333bf or 444bf sheet is not a 333 or 444 sheet.
      const event = PUZZLES.find(({ id }) => new RegExp(`\\b${id}\\b`).test(lower));
      if (event) detectedEvent = event.id;
      continue;
    }

    const sanitized = sanitizeScrambleLine(l);
    if (sanitized && validateScrambleForEvent(sanitized, detectedEvent)) {
      // TNoodle wraps one Megaminx scramble as seven 11-token lines.
      if (detectedEvent === "minx") {
        const moves = sanitized.split(/\s+/);
        if (moves.length === 11 && /^(?:R[+-]{2} D[+-]{2} ){5}U'?$/i.test(moves.join(" "))) {
          minxRows.push(sanitized);
          if (minxRows.length === 7) {
            collected.push(minxRows.join("\n"));
            minxRows = [];
          }
        } else if (moves.length === 77) {
          minxRows = [];
          collected.push(sanitized);
        }
      } else {
        collected.push(sanitized);
      }
    }
  }

  if (collected.length === 0) {
    return {
      success: false,
      eventId: targetEvent,
      scrambles: [],
      provenance: {
        source: "custom-import",
        program: "Unknown",
        importedAt: Date.now(),
      },
      error: `No valid scrambles detected for ${getPuzzle(targetEvent).name}. Verify the notation matches official WCA scrambles.`,
    };
  }

  return {
    success: true,
    eventId: detectedEvent,
    scrambles: collected,
    provenance: {
      source: program.toLowerCase().includes("tnoodle") ? "official-tnoodle" : "text-sheet",
      program,
      competitionName,
      importedAt: Date.now(),
    },
  };
}

/**
 * Load parsed scrambles into the active event queue.
 */
export function setOfficialScrambleQueue(
  eventId: EventId,
  scrambles: string[],
  provenance: ScrambleProvenance,
): void {
  if (!scrambles.length) {
    importedQueues.delete(eventId);
  } else {
    importedQueues.set(eventId, {
      eventId,
      scrambles,
      currentIndex: 0,
      provenance,
    });
  }
  notify(eventId);
}

/**
 * Clear the queue for an event (or all events).
 */
export function clearOfficialScrambleQueue(eventId?: EventId): void {
  if (eventId) {
    importedQueues.delete(eventId);
    notify(eventId);
  } else {
    const keys = Array.from(importedQueues.keys());
    importedQueues.clear();
    keys.forEach(notify);
  }
}

/**
 * Get current state of the queue for an event.
 */
export function getOfficialScrambleQueue(eventId: EventId): ImportedScrambleSet | null {
  return importedQueues.get(eventId) ?? null;
}

/**
 * Peek at the current scramble in the queue without consuming it.
 */
export function peekOfficialScramble(eventId: EventId): string | null {
  const queue = importedQueues.get(eventId);
  if (!queue || queue.currentIndex >= queue.scrambles.length) return null;
  return queue.scrambles[queue.currentIndex];
}

/**
 * Consume and advance to the next scramble in the queue.
 */
export function consumeOfficialScramble(eventId: EventId): string | null {
  const queue = importedQueues.get(eventId);
  if (!queue || queue.currentIndex >= queue.scrambles.length) return null;
  const scramble = queue.scrambles[queue.currentIndex];
  queue.currentIndex++;
  notify(eventId);
  return scramble;
}
