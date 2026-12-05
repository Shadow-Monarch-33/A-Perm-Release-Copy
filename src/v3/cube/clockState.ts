export type ClockPin = "up" | "down";

export interface ClockDial {
  angle: number;
  twelveAngle: number;
  darkFace: boolean;
  lightHand: boolean;
  lightTwelve: boolean;
}

export interface ClockFace {
  lightShell: boolean;
  dials: ClockDial[];
  pins: ClockPin[];
}

export type ClockState = [front: ClockFace, back: ClockFace];

const pinPositions = ["UL", "UR", "DL", "DR"] as const;
const mirrorPinPositions = ["UR", "UL", "DR", "DL"] as const;

export async function readClockState(scramble: string): Promise<ClockState> {
  const { puzzles } = await import("cubing/puzzles");
  const kpuzzle = await puzzles.clock.kpuzzle();
  const { DIALS, FACES, FRAME, HOUR_MARKS } = kpuzzle.defaultPattern().applyAlg(scramble).patternData;

  // WCA 12g3: each wheel move ends with every pin down on the
  // facing side. cubing.js models the dials and view rotation, not
  // the pins. Old imports can end in explicit bare corner-pin moves.
  const suffix = scramble.trim().match(/(?:^|\s)((?:[UD][RL](?:\s+|$))+)$/)?.[1];
  const raised = new Set(suffix?.trim().split(/\s+/));
  const lightFront = FRAME.orientation[0] === 1;

  function face(back: boolean): ClockFace {
    const pins = back ? mirrorPinPositions : pinPositions;
    return {
      lightShell: back ? !lightFront : lightFront,
      dials: Array.from({ length: 9 }, (_, i) => {
        const index = i + (back ? 9 : 0);
        return {
          angle: DIALS.orientation[index] * 30,
          twelveAngle: HOUR_MARKS.orientation[index] * 90,
          darkFace: FACES.pieces[index] >= 9,
          lightHand: DIALS.pieces[index] >= 9,
          lightTwelve: HOUR_MARKS.pieces[index] < 9,
        };
      }),
      pins: pins.map((pin) => raised.has(pin) !== back ? "up" : "down"),
    };
  }

  // Back indices are laid out as seen from the back, left to right,
  // exactly like the SDK SVG. Don't mirror the dials a second time.
  return [face(false), face(true)];
}
