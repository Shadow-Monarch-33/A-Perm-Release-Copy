import {it,expect} from 'vitest';
import {scrambleStickers} from '../src/core/cubePreview';

import {independentStickers} from "./fixtures/independentCube";

it.each(['R','L','U','D','F','B',"R U F2 L D B'","L2 U' B R2 D F' U2 L D2 B2 R' F"])("independent coordinate rotations match all 54 cubing preview stickers for %s",async(alg)=>{
 const expected=independentStickers(alg);const actual=await scrambleStickers(alg, true);
 for(const sticker of actual)expect(sticker.color).toBe(expected.find(s=>s.face===sticker.face&&s.row===sticker.row&&s.col===sticker.col)!.color);
});
