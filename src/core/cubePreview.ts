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
export async function scrambleStickers(scramble:string, whiteTop = false) {
 const {puzzles}=await import('cubing/puzzles');
 const puzzle=await puzzles['3x3x3'].kpuzzle();
 const pattern = puzzle.defaultPattern().applyAlg(scramble);
 return projectCube(whiteTop ? pattern.applyAlg('z2') : pattern);
}
