import {describe,it,expect} from 'vitest';
import { puzzles } from 'cubing/puzzles';
import { normalize, rotations, referenceStart, validateVariant, goal } from '../src/imports/validation';
describe('import boundary and stage goals',()=>{
 it('rejects abusive and unsupported notation',()=>{for(const s of ['', 'alert(1)', '[R,U]1000000','(((R)9)9)9','R'.repeat(2001),'4Rw'])expect(()=>normalize(s)).toThrow();expect(normalize('Rw U’')).toBe("r U'");});
 it('tests F2L on an independent pair fixture and rejects an unrelated algorithm',async()=>{
 const kp=await puzzles['3x3x3'].kpuzzle(),frames=rotations(kp);expect(frames).toHaveLength(24);
 const start=kp.defaultPattern().applyAlg("R U R'");
 expect(goal('f2l',start)).toBe(false);
 const n=validateVariant('f2l',start,"R U' R'",frames);expect(goal('f2l',start.applyAlg(n))).toBe(true);
 expect(()=>validateVariant('f2l',start,'U',frames)).toThrow();
 expect(referenceStart(kp,"y R U R'",frames).pattern.patternData.CENTERS.pieces).toEqual([0,1,2,3,4,5]);
 });
});
