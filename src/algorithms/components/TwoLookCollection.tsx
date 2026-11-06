import { useEffect, useMemo, useRef, useState } from "react";
import { Star } from "lucide-react";
import { twoLookStages, roleCase } from "../twoLook";
import { CaseDetail } from "./CaseDetail";
import { CaseDiagram } from "./CaseDiagram";
import { matchesCase } from "../browsing";
import { algorithmCases } from "../data/cases";
export function TwoLookCollection({family,query,favorites,favoritesOnly,toggle,visible,onDetail,resetFilters,onPractice,viewerAllowed=true}: {
  family:string; query:string; favorites:string[];favoritesOnly:boolean;toggle:(id:string)=>void;visible:boolean;onDetail:(detail:boolean)=>void;resetFilters:()=>void;onPractice:(id:string)=>void;viewerAllowed?:boolean;
}) {
  const [stageIndex,setStageIndex]=useState(0);
  const [selected,setSelected]=useState<string|null>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const scroll=useRef(0);
  const stage=twoLookStages.filter(s=>s.familyId===family)[stageIndex];
  const found=stage.roles.filter(r=>{
    const q=query.trim().toLowerCase();
    const reference=algorithmCases.find(c=>c.id===r.caseId)!;
    const exact = /^(?:oll\s*)?\d+$|^(?:anti)?sune$/.test(q);
    return (!favoritesOnly || favorites.includes(r.caseId)) && (exact ? matchesCase(reference,query) : !q || r.name.toLowerCase().includes(q) || matchesCase(reference,query,`CFOP 2-look ${family} ${stage.name}`));
  });
  const role=stage.roles.find(r=>r.caseId===selected);
  const entry=useMemo(()=>role?roleCase(role):null,[role]);
  const index=found.findIndex(r=>r.caseId===selected);
  useEffect(()=>{
    onDetail(!!selected);
    if(selected) document.querySelector<HTMLElement>(".case-detail-heading h2")?.focus({preventScroll:true});
    heading.current?.focus({preventScroll:true});
    window.scrollTo({top:selected?0:scroll.current,behavior:"instant"});
    return ()=>onDetail(false);
  },[selected,onDetail]);
  if(role && entry) return <CaseDetail viewerAllowed={viewerAllowed} key={`${stage.id}-${role.caseId}`} entry={entry} stage={stage} role={role}
    favorite={favorites.includes(role.caseId)} toggle={()=>toggle(role.caseId)} back={()=>setSelected(null)}
    previous={index>0?()=>setSelected(found[index-1].caseId):null} next={index>=0&&index<found.length-1?()=>setSelected(found[index+1].caseId):null} visible={visible}/>;
  return <div className="two-look-collection">
    <div className="library-section-heading"><div><h2 ref={heading} tabIndex={-1}>2-Look {family.toUpperCase()}</h2></div><button className="text-button" onClick={()=>onPractice(stage.id)}>Practice {stage.name.toLowerCase()}</button></div>
    <nav className="stage-navigation" aria-label={`2-Look ${family.toUpperCase()} stages`}>
      {twoLookStages.filter(s=>s.familyId===family).map((s,i)=><button key={s.id} aria-pressed={stageIndex===i} onClick={()=>setStageIndex(i)}>{i+1}. {s.name}</button>)}
    </nav>
    <div className="stage-summary"><p>{stage.prerequisite}</p><p>{stage.skip}</p></div>
    {found.length===0?<div className="library-empty"><h3>No matching cases</h3><p>Try another stage, search or Favorites setting.</p><button className="text-button" onClick={resetFilters}>Reset filters</button></div>:
    <div className="case-grid two-look-grid">{found.map(r=><button className="case-tile" key={r.caseId} aria-label={`Open ${r.name}`} onClick={()=>{scroll.current=window.scrollY;setSelected(r.caseId);}}>
      <CaseDiagram entry={roleCase(r)} focus={stage.id==="eo"||stage.id==="cp"?stage.id:undefined}/><div><strong>{r.name}</strong>{favorites.includes(r.caseId)&&<Star size={14} fill="currentColor"/>}</div><span>{stage.id==="eo"||stage.id==="cp"?stage.name:algorithmCases.find(c=>c.id===r.caseId)!.name}</span>
    </button>)}</div>}
  </div>;
}
