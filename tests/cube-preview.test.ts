import {expect,it} from 'vitest';
import {scrambleStickers} from '../src/core/cubePreview';

it('solved net default orientation has 54 unique positions and yellow-top colors',async()=>{
 const s=await scrambleStickers('');
 expect(s).toHaveLength(54);
 expect(new Set(s.map(v=>`${v.face}-${v.row}-${v.col}`)).size).toBe(54);
 for(const face of ['U','D','F','B','R','L']){
   expect(s.filter(v=>v.face===face).map(v=>v.color)).toEqual(Array(9).fill(face));
 }
});

it('solved net white-top orientation has 54 unique positions, nine of each face and correct white-top colors',async()=>{
 const s=await scrambleStickers('', true);
 expect(s).toHaveLength(54);
 expect(new Set(s.map(v=>`${v.face}-${v.row}-${v.col}`)).size).toBe(54);
 const faceColors={U:'D',D:'U',F:'F',B:'B',R:'L',L:'R'} as const;
 for(const [face,color] of Object.entries(faceColors)){
   expect(s.filter(v=>v.face===face).map(v=>v.color)).toEqual(Array(9).fill(color));
 }
});

it('R turn cycles strip through U/F/D/B while opposite R-net face remains unchanged (white-top)',async()=>{
 const s=await scrambleStickers('R', true);
 expect(s.filter(v=>v.face==='L').map(v=>v.color)).toEqual(Array(9).fill('R'));
 expect(s.filter(v=>v.face==='R').map(v=>v.color)).toEqual(Array(9).fill('L'));
 expect(s.filter(v=>v.face==='U'&&v.col===0).map(v=>v.color)).toEqual(Array(3).fill('B'));
 expect(s.filter(v=>v.face==='F'&&v.col===0).map(v=>v.color)).toEqual(Array(3).fill('D'));
 expect(s.filter(v=>v.face==='D'&&v.col===0).map(v=>v.color)).toEqual(Array(3).fill('F'));
});

it('inverse pairs and four-turn identity restore every actual sticker',async()=>{
 const solved=await scrambleStickers('');
 expect(await scrambleStickers("R U F2 L D B' B D' L' F2 U' R'")).toEqual(solved);
 expect(await scrambleStickers('R4 U4 F4')).toEqual(solved);
});
