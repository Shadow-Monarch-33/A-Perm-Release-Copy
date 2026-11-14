import type { EventId } from "./protocol";

function randomInt(maxExclusive: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  let value: number;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function pick<T>(items: readonly T[]): T {
  return items[randomInt(items.length)];
}

const SUFFIXES = ["", "'", "2"] as const;

/**
 * Generates axis-non-redundant cube scrambles (no repeated face, no redundant
 * opposite-face-then-same-face sequences such as R L R).
 */
function generateAxisCubeScramble(
  facesByAxis: readonly (readonly string[])[],
  length: number,
  suffixes: readonly string[] = SUFFIXES,
): string {
  const moves: string[] = [];
  let prevAxis = -1;
  let prevPrevAxis = -1;
  let prevFace = "";

  for (let i = 0; i < length; i++) {
    let axis: number;
    let face: string;
    for (;;) {
      axis = randomInt(facesByAxis.length);
      face = pick(facesByAxis[axis]);
      if (face === prevFace) continue;
      // Avoid A B A on the same axis (e.g., R L R or Uw D Uw)
      if (axis === prevAxis && axis === prevPrevAxis) continue;
      break;
    }
    moves.push(face + pick(suffixes));
    prevPrevAxis = prevAxis;
    prevAxis = axis;
    prevFace = face;
  }
  return moves.join(" ");
}

function generate333(): string {
  return generateAxisCubeScramble(
    [
      ["U", "D"],
      ["L", "R"],
      ["F", "B"],
    ],
    20,
  );
}

function generate222(): string {
  return generateAxisCubeScramble([["U"], ["R"], ["F"]], 11);
}

function generate444(): string {
  return generateAxisCubeScramble(
    [
      ["U", "D", "Uw"],
      ["L", "R", "Rw"],
      ["F", "B", "Fw"],
    ],
    42,
  );
}

function generate555(): string {
  return generateAxisCubeScramble(
    [
      ["U", "D", "Uw", "Dw"],
      ["L", "R", "Lw", "Rw"],
      ["F", "B", "Fw", "Bw"],
    ],
    60,
  );
}

function generate666(): string {
  return generateAxisCubeScramble(
    [
      ["U", "D", "Uw", "Dw", "3Uw"],
      ["L", "R", "Lw", "Rw", "3Rw"],
      ["F", "B", "Fw", "Bw", "3Fw"],
    ],
    80,
  );
}

function generate777(): string {
  return generateAxisCubeScramble(
    [
      ["U", "D", "Uw", "Dw", "3Uw", "3Dw"],
      ["L", "R", "Lw", "Rw", "3Lw", "3Rw"],
      ["F", "B", "Fw", "Bw", "3Fw", "3Bw"],
    ],
    100,
  );
}

function generatePyraminx(): string {
  const axes = ["U", "L", "R", "B"] as const;
  const dirs = ["", "'"] as const;
  const moves: string[] = [];
  let prev = "";
  for (let i = 0; i < 10; i++) {
    let f = pick(axes);
    while (f === prev) f = pick(axes);
    prev = f;
    moves.push(f + pick(dirs));
  }
  for (const tip of ["u", "l", "r", "b"] as const) {
    const r = randomInt(3);
    if (r === 1) moves.push(tip);
    else if (r === 2) moves.push(`${tip}'`);
  }
  return moves.join(" ");
}

function generateSkewb(): string {
  const axes = ["U", "L", "R", "B"] as const;
  const dirs = ["", "'"] as const;
  const moves: string[] = [];
  let prev = "";
  for (let i = 0; i < 11; i++) {
    let f = pick(axes);
    while (f === prev) f = pick(axes);
    prev = f;
    moves.push(f + pick(dirs));
  }
  return moves.join(" ");
}

function generateMegaminx(): string {
  const rows: string[] = [];
  for (let r = 0; r < 7; r++) {
    const line: string[] = [];
    for (let c = 0; c < 10; c++) {
      const face = c % 2 === 0 ? "R" : "D";
      line.push(face + (randomInt(2) === 0 ? "++" : "--"));
    }
    line.push(randomInt(2) === 0 ? "U" : "U'");
    rows.push(line.join(" "));
  }
  return rows.join("\n");
}

function generateSquare1(): string {
  const twists: string[] = [];
  for (let i = 0; i < 12; i++) {
    let top = 0;
    let bottom = 0;
    do {
      top = randomInt(12) - 5; // -5..6
      bottom = randomInt(12) - 5;
    } while (top === 0 && bottom === 0);
    twists.push(`(${top},${bottom})`);
  }
  return twists.join(" / ") + " /";
}

function generateClock(): string {
  const dialMoves = [
    "UR",
    "DR",
    "DL",
    "UL",
    "U",
    "R",
    "D",
    "L",
    "ALL",
  ] as const;
  const backMoves = ["U", "R", "D", "L", "ALL"] as const;
  const fmt = (m: string) => {
    const amount = randomInt(12) - 5; // -5..6
    return amount >= 0 ? `${m}${amount}+` : `${m}${-amount}-`;
  };
  const front = dialMoves.map(fmt).join(" ");
  const back = backMoves.map(fmt).join(" ");
  const pins = (["UR", "DR", "DL", "UL"] as const).filter(
    () => randomInt(2) === 1,
  );
  return `${front} y2 ${back}${pins.length ? " " + pins.join(" ") : ""}`;
}

export function generateServerScramble(eventId: EventId): string {
  switch (eventId) {
    case "333":
      return generate333();
    case "222":
      return generate222();
    case "444":
      return generate444();
    case "555":
      return generate555();
    case "666":
      return generate666();
    case "777":
      return generate777();
    case "pyram":
      return generatePyraminx();
    case "skewb":
      return generateSkewb();
    case "minx":
      return generateMegaminx();
    case "sq1":
      return generateSquare1();
    case "clock":
      return generateClock();
  }
}
