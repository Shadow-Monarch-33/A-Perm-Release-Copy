import { Alg } from 'cubing/alg';
import type { KPattern, KPuzzle } from 'cubing/kpuzzle';
import { f2lSolved, lastLayerOriented, orientationClass } from '../algorithms/cube';
export const supportedFamilies=['f2l','cmll','coll','cll','ell','oll','pll','zbll'] as const;
export type ImportFamily=typeof supportedFamilies[number];
export type ValidationStatus='mechanically-validated'|'independently-cross-checked'|'unresolved'|'rejected';
export type ImportedVariant={id:string;notation:string;setup:string;sourceNotation:string;sourcePath:string;holding?:string;status:ValidationStatus;transformation:string};
export type ImportedCase={id:string;sourceId:string;sourceName?:string;name:string;family:ImportFamily;group:string;signature:string;variants:ImportedVariant[]};
export function normalize(raw:string){
 if(/\d{2,}/.test(raw)||raw.length>2000)throw new Error('Algorithm too long');
 const alg=new Alg(raw.replace(/[’′]/g,"'").replace(/([URFDLB])w/g,(_,face:string)=>face.toLowerCase()));
 const moves=[];for(const move of alg.experimentalExpand()){moves.push(move);if(moves.length>300)throw new Error('Unsupported move count');}
 if(!moves.length)throw new Error('Unsupported move count');
 for(const m of moves)if(!/^[URFDLBMESurfdlbxyz](?:2'?|'|3)?$/.test(m.toString()))throw new Error('Unsupported move');
 return new Alg(moves).toString();
}
export function rotations(kp:KPuzzle){
 const found=new Map<string,string>(),queue=[''];
 while(queue.length){const r=queue.shift()!,key=kp.defaultPattern().applyAlg(r).patternData.CENTERS.pieces.join();if(found.has(key))continue;found.set(key,r);for(const a of ['x','y','z'])queue.push(`${r} ${a}`.trim());}
 return [...found.values()];
}
export function fixedFrame(p:KPattern,frames:string[]){
 const r=frames.find(r=>p.applyAlg(r).patternData.CENTERS.pieces.every((n,i)=>n===i));
 if(r===undefined)throw new Error('Unsupported center transformation');
 return {pattern:p.applyAlg(r),rotation:r};
}
export function referenceStart(kp:KPuzzle,notation:string,frames:string[]){
 const inverse=new Alg(notation).invert().toString();
 const setup=frames.map(r=>`${r} ${inverse}`.trim()).find(s=>kp.defaultPattern().applyAlg(s).patternData.CENTERS.pieces.every((n,i)=>n===i));
 if(setup===undefined)throw new Error('Unsupported frame');
 return {setup,pattern:kp.defaultPattern().applyAlg(setup)};
}
function fixed(p:KPattern,orbit:string,indices:number[]){const d=p.patternData[orbit];return indices.every(i=>d.pieces[i]===i&&d.orientation[i]===0);}
export function prerequisite(f:ImportFamily,p:KPattern){
 if(f==='f2l')return fixed(p,'CORNERS',[5,6,7])&&fixed(p,'EDGES',[4,5,6,7,9,10,11]);
 if(f==='cmll')return fixed(p,'CORNERS',[4,5,6,7])&&fixed(p,'EDGES',[5,7,8,9,10,11]);
 return f2lSolved(p)&&(f==='pll'?lastLayerOriented(p):f==='coll'||f==='zbll'?p.patternData.EDGES.orientation.slice(0,4).every(n=>n===0):f==='ell'?fixed(p,'CORNERS',[0,1,2,3]):true);
}
export function goal(f:ImportFamily,p:KPattern){
 if(!prerequisite(f,p))return false;
 if(f==='f2l')return fixed(p,'CORNERS',[4])&&fixed(p,'EDGES',[8]);
 if(['cmll','coll','cll'].includes(f))return fixed(p,'CORNERS',[0,1,2,3]);
 if(f==='oll')return lastLayerOriented(p);
 return p.experimentalIsSolved({ignorePuzzleOrientation:false,ignoreCenterOrientation:true});
}
function key(f:ImportFamily,p:KPattern){
 const d=p.patternData;
 if(f==='f2l')return [d.CORNERS.pieces.indexOf(4),d.CORNERS.orientation[d.CORNERS.pieces.indexOf(4)],d.EDGES.pieces.indexOf(8),d.EDGES.orientation[d.EDGES.pieces.indexOf(8)]].join(',');
 if(f==='oll')return orientationClass(d.CORNERS.orientation.slice(0,4),d.EDGES.orientation.slice(0,4));
 const orbits=['cmll','coll','cll'].includes(f)?['CORNERS']:f==='ell'?['EDGES']:['CORNERS','EDGES'];
 return orbits.flatMap(o=>[...d[o].pieces.slice(0,4),...d[o].orientation.slice(0,4)]).join(',');
}
export const aufs=['','U','U2',"U'"];
export function signature(f:ImportFamily,p:KPattern){
 if(['cmll','coll','cll'].includes(f))return aufs.flatMap(a=>Array.from({length:4},(_,offset)=>{const d=p.applyAlg(a).patternData.CORNERS;return [...d.pieces.slice(0,4).map(n=>(n+offset)%4),...d.orientation.slice(0,4)].join(',');})).sort()[0];
 return aufs.map(a=>key(f,p.applyAlg(a))).sort()[0];
}
export function validateVariant(f:ImportFamily,start:KPattern,notation:string,frames:string[]){
 if(!supportedFamilies.includes(f))throw new Error('Unsupported family');
 if(!prerequisite(f,start))throw new Error('Starting prerequisites not met');
 for(const before of aufs){
  const result=start.applyAlg(`${before} ${notation}`);
  const normalized=fixedFrame(result,frames);
  for(const after of aufs){if(goal(f,normalized.pattern.applyAlg(after)))return `${before} ${notation} ${normalized.rotation} ${after}`.trim();}
 }
 throw new Error('Stage goal not reached');
}
