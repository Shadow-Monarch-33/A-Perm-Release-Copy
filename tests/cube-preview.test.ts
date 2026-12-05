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
 const faceColors={U:'D',D:'U',F:'F',B:'B',R:'R',L:'L'} as const;
 for(const [face,color] of Object.entries(faceColors)){
   expect(s.filter(v=>v.face===face).map(v=>v.color)).toEqual(Array(9).fill(color));
 }
});

it('R turns the physical right column from the white-up, green-front starting position',async()=>{
 const s=await scrambleStickers('R', true);
 const rows=(face:string)=>s.filter(v=>v.face===face).sort((a,b)=>a.row-b.row||a.col-b.col).map(v=>v.color).join('');
 expect(rows('U')).toBe('DDFDDFDDF'); // Green on right of otherwise white U.
 expect(rows('F')).toBe('FFUFFUFFU'); // Yellow on right of otherwise green F.
 expect(rows('D')).toBe('UUBUUBUUB'); // Blue on right of otherwise yellow D.
 expect(rows('B')).toBe('DBBDBBDBB'); // White on left when viewed from the back.
 expect(rows('R')).toBe('RRRRRRRRR');
 expect(rows('L')).toBe('LLLLLLLLL');
});

it('inverse pairs and four-turn identity restore every actual sticker',async()=>{
 const solved=await scrambleStickers('');
 expect(await scrambleStickers("R U F2 L D B' B D' L' F2 U' R'")).toEqual(solved);
 expect(await scrambleStickers('R4 U4 F4')).toEqual(solved);
});
