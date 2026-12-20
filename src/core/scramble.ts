import { randomScrambleForEvent } from "cubing/scramble";
import { normalize222Scramble } from "./scramble222";
import type { EventId } from "./events";
import {
  consumeOfficialScramble,
  getOfficialScrambleQueue,
  type ScrambleProvenance,
} from "./officialScrambleImport";

export interface ActiveScrambleMeta {
  scramble: string;
  eventId: EventId;
  isOfficial: boolean;
  provenance?: ScrambleProvenance;
  queueIndex?: number;
  queueTotal?: number;
}

export async function generateScramble(eventId: EventId = "333"): Promise<string> {
  const official = consumeOfficialScramble(eventId);
  if (official) {
    return official;
  }
  return generatePracticeScramble(eventId);
}

export async function generatePracticeScramble(eventId: EventId): Promise<string> {
  const scramble = (await randomScrambleForEvent(eventId)).toString();
  return eventId === "222" ? normalize222Scramble(scramble) : scramble;
}

// Only the newest async request for the active event may publish its result.
export function latestScrambleRequest(generate = generateScramble) {
  let version = 0;
  let currentEvent: EventId = "333";
  return async (
    eventOrPublish: EventId | ((scramble: string, eventId?: EventId) => void),
    publishOrFail?: ((scramble: string, eventId?: EventId) => void) | ((eventId?: EventId) => void),
    maybeFail?: (eventId?: EventId) => void,
  ) => {
    let eventId: EventId = "333";
    let publish: (scramble: string, eventId?: EventId) => void;
    let fail: ((eventId?: EventId) => void) | undefined;

    if (typeof eventOrPublish === "function") {
      publish = eventOrPublish;
      fail = publishOrFail as ((eventId?: EventId) => void) | undefined;
    } else {
      eventId = eventOrPublish;
      publish = publishOrFail as (scramble: string, eventId?: EventId) => void;
      fail = maybeFail;
    }

    const request = ++version;
    currentEvent = eventId;
    try {
      const value = await generate(eventId);
      if (request === version && currentEvent === eventId) {
        publish(value, eventId);
      }
    } catch {
      if (request === version && currentEvent === eventId) {
        fail?.(eventId);
      }
    }
  };
}

export function getActiveScrambleProvenance(eventId: EventId): {
  isOfficial: boolean;
  provenance?: ScrambleProvenance;
  currentIndex?: number;
  total?: number;
} {
  const q = getOfficialScrambleQueue(eventId);
  if (!q) {
    return { isOfficial: false };
  }
  return {
    isOfficial: true,
    provenance: q.provenance,
    currentIndex: q.currentIndex,
    total: q.scrambles.length,
  };
}
