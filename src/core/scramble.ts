import { randomScrambleForEvent } from "cubing/scramble";
export async function generateScramble() {
  return (await randomScrambleForEvent("333")).toString();
}
// Only the newest async request may publish its result.
export function latestScrambleRequest(generate = generateScramble) {
  let version = 0;
  return async (publish: (scramble: string) => void, fail: () => void) => {
    const request = ++version;
    try {
      const value = await generate();
      if (request === version) publish(value);
    } catch {
      if (request === version) fail();
    }
  };
}
