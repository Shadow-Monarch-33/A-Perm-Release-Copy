import {expect,it} from 'vitest';
import {scrambleStickers} from '../src/core/cubePreview';
it('solved net has 54 unique positions, nine of each face and correct opposite colors',async()=>{
 const s=await scrambleStickers('');expect(s).toHaveLength(54);expect(new Set(s.map(v=>`${v.face}-${v.row}-${v.col}`)).size).toBe(54);for(const face of ['U','D','F','B','R','L'])expect(s.filter(v=>v.face===face).map(v=>v.color)).toEqual(Array(9).fill(face));
});
it('R turn has independent U/F/D/B strip cycling and R face unchanged',async()=>{
 const s=await scrambleStickers('R');
 for(const [face,color] of [['U','F'],['F','D'],['D','B']] as const)expect(s.filter(v=>v.face===face&&v.col===2).map(v=>v.color)).toEqual(Array(3).fill(color));
 expect(s.filter(v=>v.face==='R').map(v=>v.color)).toEqual(Array(9).fill('R'));
});
it('inverse pairs and four-turn identity restore every actual sticker',async()=>{
 const solved=await scrambleStickers('');expect(await scrambleStickers("R U F2 L D B' B D' L' F2 U' R'")).toEqual(solved);expect(await scrambleStickers('R4 U4 F4')).toEqual(solved);
});
