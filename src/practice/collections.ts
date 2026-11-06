import { algorithmCases } from '../algorithms/data/cases';
import { twoLookStages, roleCase } from '../algorithms/twoLook';
export const collections = [
  {id:'full-pll',name:'Full PLL',family:'pll'},
  {id:'full-oll',name:'Full OLL',family:'oll'},
  ...twoLookStages.map(s=>({id:s.id,name:`2-Look ${s.familyId.toUpperCase()} · ${s.name}`,family:s.familyId})),
];
export function collection(id:string){
  const definition=collections.find(c=>c.id===id);
  if(!definition)throw new Error('Unknown practice collection');
  const stage=twoLookStages.find(s=>s.id===id);
  const entries=stage?stage.roles.map(roleCase):algorithmCases.filter(c=>c.familyId===definition.family);
  return {...definition,stage,entries,label:(caseId:string)=>stage?.roles.find(r=>r.caseId===caseId)?.name??entries.find(c=>c.id===caseId)?.name??'Unknown case'};
}
export function eligibleCases(id:string,filter:'all'|'favorites'|'selected'|'group',ids:string[],group:string){
  return collection(id).entries.filter(c=>filter==='all'||filter==='group'&&c.subgroup===group||(filter==='favorites'||filter==='selected')&&ids.includes(c.id)).map(c=>c.id);
}
export function shuffle<T>(items:readonly T[],random= Math.random){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
export function draw(eligible:string[],bag:string[],last:string|undefined,random=Math.random){
  if(!eligible.length)throw new Error('Choose at least one case');
  const cycle=bag.length?[...bag]:shuffle(eligible,random);
  if(cycle[0]===last&&cycle.length>1)[cycle[0],cycle[1]]=[cycle[1],cycle[0]];
  return {caseId:cycle[0],bag:cycle.slice(1)};
}
export function choices(collectionId:string,caseId:string,random=Math.random){
  const ids=collection(collectionId).entries.map(c=>c.id);
  if(!ids.includes(caseId))throw new Error('Case outside collection');
  return shuffle([caseId,...shuffle(ids.filter(id=>id!==caseId),random).slice(0,3)],random);
}
