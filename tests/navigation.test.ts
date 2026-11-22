import { describe, expect, it } from "vitest";
import {
  normalizeShareHash,
  parseRoomQuery,
  peekLegacyShareType,
  resolveLegacyEntry,
} from "../src/app/legacyLinks";
import {
  competeSubmodeFromPathname,
  destinationFromPathname,
  pathForDestination,
  pathForPracticeMode,
  practiceModeFromPathname,
  roomCodeFromPathname,
} from "../src/app/routePaths";
import {
  reduceActivityMap,
  summarizeActivities,
  type ActivityEntry,
} from "../src/app/ActivityProvider";
import {
  NAV_TREE,
  findAncestorExpandKeys,
  isNavNodeAncestor,
  isNavPathExactActive,
} from "../src/app/navTree";

function encodeShare(payload: unknown): string {
  const json = JSON.stringify(payload);
  const b64 = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `#aperm-share=${b64}`;
}

describe("legacyLinks", () => {
  it("parses valid 6-char room codes and rejects invalid values", () => {
    expect(parseRoomQuery("?room=ab12cd")).toBe("AB12CD");
    expect(parseRoomQuery("room=XY99ZW&foo=bar")).toBe("XY99ZW");
    expect(parseRoomQuery("?room=short")).toBeNull();
    expect(parseRoomQuery("?room=INVALID!")).toBeNull();
    expect(parseRoomQuery("")).toBeNull();
  });

  it("normalizes share hashes and identifies challenge vs ghost shares safely", () => {
    const challengeHash = encodeShare({ version: 1, type: "challenge" });
    const ghostHash = encodeShare({ version: 1, type: "ghost" });

    expect(peekLegacyShareType(challengeHash)).toBe("challenge");
    expect(peekLegacyShareType(`#${challengeHash.slice(1)}`)).toBe("challenge");
    expect(peekLegacyShareType(`#/${challengeHash.slice(1)}`)).toBe("challenge");
    expect(peekLegacyShareType(ghostHash)).toBe("ghost");
    expect(peekLegacyShareType("#aperm-share=%%%bad%%%")).toBeNull();
    expect(normalizeShareHash("#aperm-share=" + "a".repeat(50001))).toBeNull();
  });

  it("resolves legacy share hashes and room query params to canonical routes", () => {
    const challenge = resolveLegacyEntry(
      "",
      encodeShare({ version: 1, type: "challenge" }),
    );
    expect(challenge?.route).toBe("/compete/challenges");
    expect(challenge?.shareType).toBe("challenge");

    const ghost = resolveLegacyEntry(
      "",
      encodeShare({ version: 1, type: "ghost" }),
    );
    expect(ghost?.route).toBe("/compete/ghost");
    expect(ghost?.shareType).toBe("ghost");

    const room = resolveLegacyEntry("?room=abc123", "#/timer");
    expect(room).toEqual({
      route: "/compete/battle/ABC123",
      roomCode: "ABC123",
      shareHash: null,
      shareType: null,
    });

    expect(resolveLegacyEntry("", "#/algorithms")).toBeNull();
  });
});

describe("routePaths", () => {
  it("maps canonical routes deterministically", () => {
    expect(destinationFromPathname("/")).toBe("timer");
    expect(destinationFromPathname("/timer")).toBe("timer");
    expect(destinationFromPathname("/progress/charts")).toBe("progress");
    expect(destinationFromPathname("/algorithms/cfop/pll")).toBe("algorithms");
    expect(destinationFromPathname("/practice/execution")).toBe("practice");
    expect(destinationFromPathname("/compete/challenges")).toBe("compete");
    expect(destinationFromPathname("/compete/battle/AB12CD")).toBe("compete");
    expect(destinationFromPathname("/compete/ghost")).toBe("compete");
    expect(destinationFromPathname("/unknown")).toBe("timer");

    expect(pathForDestination("progress")).toBe("/progress");
    expect(pathForDestination("compete")).toBe("/compete/battle");
    expect(pathForPracticeMode("execution")).toBe("/practice/execution");
    expect(practiceModeFromPathname("/practice/recall")).toBe("recall");
    expect(competeSubmodeFromPathname("/compete/ghost")).toBe("ghost");
    expect(roomCodeFromPathname("/compete/battle/ab12cd")).toBe("AB12CD");
  });
});

describe("ActivityProvider state helpers", () => {
  it("distinguishes timer locks, guarded rooms, and unblocked unsaved records", () => {
    let map: ReadonlyMap<string, ActivityEntry> = new Map();
    expect(summarizeActivities(map)).toEqual({
      entries: [],
      hasActiveTimer: false,
      hasGuardedActivity: false,
      isLocked: false,
      activeReason: null,
    });

    map = reduceActivityMap(map, {
      type: "set",
      entry: { id: "unsaved-1", kind: "unsaved", label: "Pending save" },
    });
    expect(summarizeActivities(map).hasGuardedActivity).toBe(false);
    expect(summarizeActivities(map).isLocked).toBe(false);

    map = reduceActivityMap(map, {
      type: "set",
      entry: { id: "battle-room", kind: "room", label: "Live Battle room" },
    });
    expect(summarizeActivities(map).hasGuardedActivity).toBe(true);
    expect(summarizeActivities(map).hasActiveTimer).toBe(false);
    expect(summarizeActivities(map).isLocked).toBe(false);

    map = reduceActivityMap(map, {
      type: "set",
      entry: { id: "solo-timer", kind: "timer", label: "Solo timer" },
    });
    expect(summarizeActivities(map).hasActiveTimer).toBe(true);
    expect(summarizeActivities(map).isLocked).toBe(true);

    map = reduceActivityMap(map, { type: "clear", id: "solo-timer" });
    map = reduceActivityMap(map, { type: "clear", id: "battle-room" });
    expect(summarizeActivities(map).hasGuardedActivity).toBe(false);
  });
});

describe("navTree expandable hierarchy", () => {
  it("contains only real destinations, methods, and stage routes", () => {
    expect(NAV_TREE.map((d) => d.id)).toEqual([
      "timer",
      "algorithms",
      "practice",
      "compete",
      "progress",
    ]);
    expect(NAV_TREE[0].children).toBeUndefined();
    const alg = NAV_TREE.find((d) => d.id === "algorithms")!;
    expect(alg.methods?.map((m) => m.id)).toContain("cfop");
    expect(alg.methods?.map((m) => m.id)).toContain("roux");
    expect(alg.methods?.map((m) => m.id)).toContain("zz");
    expect(alg.methods?.map((m) => m.id)).toContain("lbl");
  });

  it("identifies exact active paths, ancestors, and auto-expand keys cleanly", () => {
    expect(isNavPathExactActive("/timer", "/")).toBe(true);
    expect(isNavPathExactActive("/compete/battle", "/compete")).toBe(true);
    expect(isNavPathExactActive("/algorithms/roux/cmll", "/algorithms/roux/cmll")).toBe(true);

    expect(isNavNodeAncestor("/algorithms", "/algorithms/roux/cmll")).toBe(true);
    expect(isNavNodeAncestor("/algorithms/roux", "/algorithms/roux/cmll")).toBe(true);
    expect(isNavNodeAncestor("/algorithms/roux/cmll", "/algorithms/roux/cmll")).toBe(false);

    expect(findAncestorExpandKeys("/algorithms/roux/cmll")).toEqual([
      "algorithms",
      "algorithms:roux",
    ]);
    expect(findAncestorExpandKeys("/algorithms/cfop/oll")).toEqual([
      "algorithms",
      "algorithms:cfop",
    ]);
    expect(findAncestorExpandKeys("/practice/execution")).toEqual(["practice"]);
    expect(findAncestorExpandKeys("/compete/ghost")).toEqual(["compete"]);
    expect(findAncestorExpandKeys("/progress/sessions")).toEqual(["progress"]);
  });
});
