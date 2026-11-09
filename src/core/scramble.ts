import { randomScrambleForEvent } from "cubing/scramble";
import type { EventId } from "./events";

export async function generateScramble(eventId: EventId = "333"): Promise<string> {
  return (await randomScrambleForEvent(eventId)).toString();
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
