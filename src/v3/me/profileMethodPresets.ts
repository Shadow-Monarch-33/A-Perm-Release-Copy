import type { EventId } from "../../core/events";

const three = ["CFOP", "Roux", "ZZ", "Petrus", "Beginner"] as const;
const blind = ["Old Pochmann", "M2 / Old Pochmann", "3-Style"] as const;
const bigBlind = ["3-Style", "Commutators"] as const;

// Suggestions aren't a validation list: cubers can always save their own method.
// Sources: jperm.net/2x2/faster, jperm.net/bld/faster, CubeSkills big cube/Yau
// tutorials and Westlund's Megaminx guide, Sarah Strong's own Skewb tutorial,
// CubeZone's Square-1 overview, and Tingman's Bencisco FTO tutorial.
const presets: Record<EventId, readonly string[]> = {
  "222": ["Ortega", "CLL", "EG", "Layer by layer"],
  "333": three,
  "333oh": three,
  "444": ["Yau", "Reduction"],
  "555": ["Reduction", "Yau5"],
  "666": ["Reduction"],
  "777": ["Reduction"],
  "333bf": blind,
  "444bf": bigBlind,
  "555bf": bigBlind,
  "clock": ["7-Simul", "10-Move Flipless"],
  "minx": ["Westlund", "Beginner star-first"],
  "pyram": ["V-First (L4E)", "Layer by layer"],
  "skewb": ["Sarah’s Beginner", "Sarah’s Intermediate", "Sarah’s Advanced"],
  "fto": ["Bencisco"],
  "sq1": ["Vandenbergh", "OBL"],
};

export function methodsForPuzzle(event: EventId): readonly string[] {
  return presets[event];
}
