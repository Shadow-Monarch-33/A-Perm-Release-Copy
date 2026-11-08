// Independent expected-state model: integer positions and outward normals.
// No cubing.js or application geometry is used to construct expected stickers.
import {it,expect} from 'vitest';
import {scrambleStickers} from '../src/core/cubePreview';

const normals:Record<string,number[]> = {
  U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1],
  B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0],
};
const position = (face:string, row:number, col:number) => ({
  U: [col - 1, 1, row - 1], D: [col - 1, -1, 1 - row],
  F: [col - 1, 1 - row, 1], B: [1 - col, 1 - row, -1],
  R: [1, 1 - row, 1 - col], L: [-1, 1 - row, col - 1],
} as Record<string,number[]>)[face];
const dot = (a:number[], b:number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a:number[], b:number[]) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
// A clockwise turn as viewed from outside is -90 degrees about its outward normal.
const rotate = (v:number[], normal:number[]) => cross(normal, v).map((x, i) => -x + normal[i] * dot(v, normal));
const equal = (a:number[], b:number[]) => a.every((x, i) => x === b[i]);

export function independentStickers(alg:string) {
  let state = Object.entries(normals).flatMap(([face, normal]) =>
    Array.from({ length: 9 }, (_, i) => ({
      position: position(face, Math.floor(i / 3), i % 3),
      normal: [...normal], color: face,
    })),
  );
  for (const move of alg.trim().split(/\s+/).filter(Boolean)) {
    if (!/^[URFDLB](2|')?$/.test(move)) throw new Error(`Unsupported independent move: ${move}`);
    const normal = normals[move[0]];
    const turns = move.endsWith('2') ? 2 : move.endsWith("'") ? 3 : 1;
    for (let i = 0; i < turns; i++) {
      state = state.map(sticker => dot(sticker.position, normal) === 1 ? {
        ...sticker,
        position: rotate(sticker.position, normal),
        normal: rotate(sticker.normal, normal),
      } : sticker);
    }
  }
  // Apply z2 whole-cube rotation for white-top scramble preview (180 deg around F normal [0, 0, 1])
  state = state.map(s => ({
    ...s,
    position: [-s.position[0], -s.position[1], s.position[2]],
    normal: [-s.normal[0], -s.normal[1], s.normal[2]],
  }));
  return Object.entries(normals).flatMap(([face, normal]) =>
    Array.from({ length: 9 }, (_, i) => {
      const row = Math.floor(i / 3), col = i % 3;
      const sticker = state.find(s => equal(s.position, position(face, row, col)) && equal(s.normal, normal));
      if (!sticker) throw new Error(`Missing expected sticker: ${face}${row}${col}`);
      return { face, row, col, color: sticker.color };
    }),
  );
}


it.each(['R','L','U','D','F','B',"R U F2 L D B'","L2 U' B R2 D F' U2 L D2 B2 R' F"])("independent coordinate rotations match all 54 cubing preview stickers for %s",async(alg)=>{
 const expected=independentStickers(alg);const actual=await scrambleStickers(alg, true);
 for(const sticker of actual)expect(sticker.color).toBe(expected.find(s=>s.face===sticker.face&&s.row===sticker.row&&s.col===sticker.col)!.color);
});
