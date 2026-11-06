import type { KPattern, KPuzzle } from 'cubing/kpuzzle';
import { casePattern, orientationClass, f2lSolved, lastLayerOriented } from '../algorithms/cube';
import { pllCases } from '../algorithms/data/pll';
import patterns from '../algorithms/data/oll-patterns.json';
import { recognizeStage, stageGoal, stagePrerequisite } from '../algorithms/twoLook';
import { collection } from './collections';
export const aufMoves=['','U','U2',"U'"] as const;
export const alignments=['',"U'",'U2','U'] as const;
export function pllClass(corners:number[],edges:number[]){
  const keys:string[]=[];
  for(let shift=0;shift<4;shift++)for(let offset=0;offset<4;offset++)
    keys.push([corners,edges].flatMap(p=>[...p.slice(shift),...p.slice(0,shift)].map(n=>(n+offset)%4)).join(''));
  return keys.sort()[0];
}
export function classify(collectionId:string,p:KPattern):string|'skip'{
  const c=collection(collectionId);
  if(c.stage){const match=recognizeStage(c.stage,p);return match==='skip'?'skip':match.role.caseId;}
  if(!stagePrerequisite(c.family==='oll'?'eo':'cp',p))throw new Error('Invalid practice prerequisite');
  const d=p.patternData;
  if(c.family==='oll'){
    const key=orientationClass(d.CORNERS.orientation.slice(0,4),d.EDGES.orientation.slice(0,4));
    if(key==='00000000')return 'skip';
    const match=patterns.cases.find(f=>orientationClass(f.corners,f.edges)===key);
    if(match)return `oll-${match.number}`;
  }else{
    const key=pllClass(d.CORNERS.pieces.slice(0,4),d.EDGES.pieces.slice(0,4));
    if(key===pllClass([0,1,2,3],[0,1,2,3]))return 'skip';
    const match=pllCases.find(f=>pllClass(f.corners,f.edges)===key);
    if(match)return match.id;
  }
  throw new Error('Unclassified practice state');
}
export function presentation(kp:KPuzzle,collectionId:string,caseId:string,auf:number){
  if(!Number.isInteger(auf)||auf<0||auf>3)throw new Error('Invalid AUF');
  const c=collection(collectionId),entry=c.entries.find(e=>e.id===caseId);
  if(!entry)throw new Error('Unknown practice case');
  const start=casePattern(kp,entry).applyAlg(aufMoves[auf]);
  if(classify(collectionId,start)!==caseId)throw new Error('Practice identity mismatch');
  const result=start.applyAlg(`${alignments[auf]} ${entry.variants[0].notation}`);
  if(c.stage?!stageGoal(c.stage.id,result):!f2lSolved(result)||!lastLayerOriented(result)||c.family==='pll'&&!result.experimentalIsSolved({ignorePuzzleOrientation:false,ignoreCenterOrientation:true}))throw new Error('Practice solution mismatch');
  const d=start.patternData;
  return {entry:{...entry,corners:d.CORNERS.pieces.slice(0,4),edges:d.EDGES.pieces.slice(0,4),cornerOrientation:d.CORNERS.orientation.slice(0,4),edgeOrientation:d.EDGES.orientation.slice(0,4)},
    variant:{...entry.variants[0],setup:`${entry.variants[0].setup} ${aufMoves[auf]}`,notation:`${alignments[auf]} ${entry.variants[0].notation}`},alignment:alignments[auf],reference:entry.variants[0],start};
}
