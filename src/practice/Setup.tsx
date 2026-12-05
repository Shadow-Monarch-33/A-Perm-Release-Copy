import { ChoiceOption, ChoiceSelect } from "../components/ui/ChoiceSelect";
import {useEffect,useState} from 'react';
import {algorithmCases} from '../algorithms/data/cases';
import {favoritesKey,normalizeFavorites} from '../algorithms/favorites';
import {collections,collection,eligibleCases} from './collections';
import type {Config,Mode} from './session';
const validIds=new Set(algorithmCases.map(c=>c.id));
export function Setup({visible,initial,disabled,start,execute,onModeChange}: {visible:boolean;initial?:Partial<Config>;disabled:boolean;start:(config:Config)=>void;execute:()=>void;onModeChange?:(mode:Mode)=>void}){
 const [mode,setMode]=useState<Mode>(initial?.mode??'recognition');const [id,setId]=useState(initial?.collectionId??'full-pll');
 const [filter,setFilter]=useState<'all'|'favorites'|'selected'|'group'>('all'),[selected,setSelected]=useState<string[]>(initial?.eligibleIds??[]),[favorites,setFavorites]=useState<string[]>([]),[group,setGroup]=useState('');const [length,setLength]=useState<10|20|null>(initial?.length??10);
 const [trackedInitialMode,setTrackedInitialMode]=useState<Mode|undefined>(initial?.mode);
 if(initial?.mode&&initial.mode!==trackedInitialMode){setTrackedInitialMode(initial.mode);if(initial.mode!==mode)setMode(initial.mode);}
 const c=collection(id),groups=[...new Set(c.entries.map(e=>e.subgroup))];
 useEffect(()=>{if(visible)try{setFavorites(normalizeFavorites(JSON.parse(localStorage.getItem(favoritesKey)??'null'),validIds));}catch{setFavorites([]);}},[visible]);
 const ids=eligibleCases(id,filter,filter==='favorites'?favorites:selected,group);
 return <div className="practice-setup">
  <div className="practice-config">
   <label>Mode<ChoiceSelect aria-label="Practice mode" value={mode} onValueChange={(value) => {if(value==='execution'){execute();return;}const next=value as Mode;setMode(next);onModeChange?.(next);}}><ChoiceOption value="recognition">Recognition</ChoiceOption><ChoiceOption value="recall">Algorithm Recall</ChoiceOption><ChoiceOption value="execution">Execution</ChoiceOption></ChoiceSelect></label>
   <label>Collection<ChoiceSelect aria-label="Practice collection" value={id} onValueChange={(value) => {setId(value);setFilter('all');setSelected([]);setGroup('');}}>{collections.map(x=><ChoiceOption key={x.id} value={x.id}>{x.name} · {collection(x.id).entries.length}</ChoiceOption>)}</ChoiceSelect></label>
   <label>Cases<ChoiceSelect aria-label="Practice cases" value={filter} onValueChange={(value) => {setFilter(value as typeof filter);if(value==='group')setGroup(groups[0]);}}><ChoiceOption value="all">All cases</ChoiceOption><ChoiceOption value="favorites">Favorites</ChoiceOption><ChoiceOption value="selected">Selected cases</ChoiceOption>{id.startsWith('full-')&&<ChoiceOption value="group">Group</ChoiceOption>}</ChoiceSelect></label>
   <label>Length<ChoiceSelect aria-label="Session length" value={length??'endless'} onValueChange={(value) => setLength(value==='endless'?null:Number(value) as 10|20)}><ChoiceOption value="10">10 questions</ChoiceOption><ChoiceOption value="20">20 questions</ChoiceOption><ChoiceOption value="endless">Endless</ChoiceOption></ChoiceSelect></label>
  </div>
  {filter==='group'&&<label className="practice-group">Group<ChoiceSelect aria-label="Practice group" value={group} onValueChange={(value) => setGroup(value)}>{groups.map(g=><ChoiceOption key={g}>{g}</ChoiceOption>)}</ChoiceSelect></label>}
  {filter==='selected'&&<fieldset className="practice-case-selection"><legend>Select cases</legend><div>{c.entries.map(e=><label key={e.id}><input type="checkbox" checked={selected.includes(e.id)} onChange={event=>setSelected(prev=>event.target.checked?[...prev,e.id]:prev.filter(x=>x!==e.id))}/>{c.label(e.id)}</label>)}</div></fieldset>}
  <div className="practice-start"><span>{ids.length} eligible {ids.length===1?'case':'cases'}</span><button disabled={disabled||!ids.length} onClick={()=>start({mode,collectionId:id,eligibleIds:ids,length})}>Start practice</button></div>
  {!ids.length&&<p className="muted">{filter==='favorites'?'No favorites in this collection. Save cases in Algorithms or choose another selection.':'Choose at least one case to start.'}</p>}
 </div>;
}
