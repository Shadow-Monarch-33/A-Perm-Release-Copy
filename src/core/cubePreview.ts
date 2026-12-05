import geometry from './cubeGeometry.json' with {type:'json'};
import type {KPattern} from 'cubing/kpuzzle';
export function projectCube(pattern:KPattern) {
 return geometry.map(sticker=>{
  const orbit=pattern.patternData[sticker.orbit];
  const count=sticker.orbit==='CORNERS'?3:sticker.orbit==='EDGES'?2:1;
  const orientation=(sticker.orientation-orbit.orientation[sticker.location]+count)%count;
  const source=geometry.find(s=>s.orbit===sticker.orbit&&s.location===orbit.pieces[sticker.location]&&s.orientation===orientation);
  if(!source)throw new Error('Invalid cube sticker');
  return {...sticker,color:source.face};
 });
}
// The cube geometry's default palette is yellow U, green F, red R. For the
// white-up Solve palette (WCA 4d1), recolor the pieces, not their positions:
// rotating a post-scramble pattern (e.g. z2) moves an R turn to the left.
export function whiteTopStickerColor<Color extends string>(color: Color): Color | 'U' | 'D' {
 return color === 'U' ? 'D' : color === 'D' ? 'U' : color;
}

export async function scrambleStickers(scramble:string, whiteTop = false) {
 const {puzzles}=await import('cubing/puzzles');
 const puzzle=await puzzles['3x3x3'].kpuzzle();
 const pattern = puzzle.defaultPattern().applyAlg(scramble);
 const stickers = projectCube(pattern);
 return whiteTop ? stickers.map(sticker => ({
  ...sticker, color: whiteTopStickerColor(sticker.color),
 })) : stickers;
}
