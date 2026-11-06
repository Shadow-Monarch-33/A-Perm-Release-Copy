import {useEffect,useState} from 'react';
import {algorithmCases} from '../algorithms/data/cases';
import {favoritesKey,normalizeFavorites} from '../algorithms/favorites';
import {collections,collection,eligibleCases} from './collections';
import type {Config,Mode} from './session';
const validIds=new Set(algorithmCases.map(c=>c.id));
export function Setup({visible,initial,disabled,start,execute}: {visible:boolean;initial?:Partial<Config>;disabled:boolean;start:(config:Config)=>void;execute:()=>void}){
 const [mode,setMode]=useState<Mode>(initial?.mode??'recognition');const [id,setId]=useState(initial?.collectionId??'full-pll');
 const [filter,setFilter]=useState<'all'|'favorites'|'selected'|'group'>('all'),[selected,setSelected]=useState<string[]>(initial?.eligibleIds??[]),[favorites,setFavorites]=useState<string[]>([]),[group,setGroup]=useState('');const [length,setLength]=useState<10|20|null>(initial?.length??10);
 const c=collection(id),groups=[...new Set(c.entries.map(e=>e.subgroup))];
 useEffect(()=>{if(visible)try{setFavorites(normalizeFavorites(JSON.parse(localStorage.getItem(favoritesKey)??'null'),validIds));}catch{setFavorites([]);}},[visible]);
 const ids=eligibleCases(id,filter,filter==='favorites'?favorites:selected,group);
 return <div className="practice-setup">
  <div className="practice-config">
   <label>Mode<select aria-label="Practice mode" value={mode} onChange={e=>e.target.value==='execution'?execute():setMode(e.target.value as Mode)}><option value="recognition">Recognition</option><option value="recall">Algorithm Recall</option><option value="execution">Execution</option></select></label>
   <label>Collection<select aria-label="Practice collection" value={id} onChange={e=>{setId(e.target.value);setFilter('all');setSelected([]);setGroup('');}}>{collections.map(x=><option key={x.id} value={x.id}>{x.name} · {collection(x.id).entries.length}</option>)}</select></label>
   <label>Cases<select aria-label="Practice cases" value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);if(e.target.value==='group')setGroup(groups[0]);}}><option value="all">All cases</option><option value="favorites">Favorites</option><option value="selected">Selected cases</option>{id.startsWith('full-')&&<option value="group">Group</option>}</select></label>
   <label>Length<select aria-label="Session length" value={length??'endless'} onChange={e=>setLength(e.target.value==='endless'?null:Number(e.target.value) as 10|20)}><option value="10">10 questions</option><option value="20">20 questions</option><option value="endless">Endless</option></select></label>
  </div>
  {filter==='group'&&<label className="practice-group">Group<select aria-label="Practice group" value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select></label>}
  {filter==='selected'&&<fieldset className="practice-case-selection"><legend>Select cases</legend><div>{c.entries.map(e=><label key={e.id}><input type="checkbox" checked={selected.includes(e.id)} onChange={event=>setSelected(prev=>event.target.checked?[...prev,e.id]:prev.filter(x=>x!==e.id))}/>{c.label(e.id)}</label>)}</div></fieldset>}
  <div className="practice-start"><span>{ids.length} eligible {ids.length===1?'case':'cases'}</span><button disabled={disabled||!ids.length} onClick={()=>start({mode,collectionId:id,eligibleIds:ids,length})}>Start practice</button></div>
  {!ids.length&&<p className="muted">{filter==='favorites'?'No favorites in this collection. Save cases in Algorithms or choose another selection.':'Choose at least one case to start.'}</p>}
 </div>;
}
