import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { compactCubeNotation } from "../src/algorithms/compactNotation";
import { buildMethodStages } from "../src/v3/learn/MethodOverview";
import { METHOD_WORKSHOPS } from "../src/v3/learn/methodWorkshops";
import { projectCube } from "../src/core/cubePreview";
import { projectSyncCube } from "../src/v3/cube/stagePresets";
import { BEGINNER_STAGES, BEGINNER_WALKTHROUGH } from "../src/algorithms/data/beginnerLbl";
import { CFOP_CROSS_GUIDE, CFOP_WALKTHROUGH } from "../src/algorithms/data/cfopCross";
import { ZZ_EOCROSS_EXAMPLES, ZZ_F2L_CASES, ZZ_OCLL_CASES, ZZ_WALKTHROUGH } from "../src/algorithms/data/zz";
import { ROUX_WALKTHROUGH } from "../src/algorithms/data/roux";

const base = (await cube3x3x3.kpuzzle()).defaultPattern();
const signature = (cells: {face:string; row:number; col:number; color:string}[]) =>
  cells.map(s => s.face+s.row+s.col+s.color).sort().join("");
function replay(setup:string, alg:string) {
  for (const text of [setup, alg]) {
    expect(base.kpuzzle.algToTransformation(compactCubeNotation(text)).isIdentical(base.kpuzzle.algToTransformation(text)), text).toBe(true);
  }
  let pattern = base.applyAlg(setup);
  let path = setup;
  const moves = [...new Alg(alg).expand().childAlgNodes()].map(String);
  expect(moves.length).toBeGreaterThan(0);
  for (let i = 0; i <= moves.length; i++) {
    expect(signature(projectSyncCube(path)), path).toBe(signature(projectCube(pattern)));
    if (i < moves.length) {
      path += " " + moves[i];
      pattern = pattern.applyAlg(moves[i]);
    }
  }
  return pattern;
}
describe("exact method lesson and walkthrough replays", () => {
  for (const method of ["cfop","roux","zz","lbl",...Object.keys(METHOD_WORKSHOPS)]) {
    const examples = buildMethodStages(method).flatMap(s => s.examples ?? []);
    it(method+" · "+examples.length+" on-page formulas, setup and every move", () => {
      expect(examples.length).toBeGreaterThan(0);
      for(const e of examples) {
        expect(e.setup,e.id).toBeTruthy();
        expect(e.alg,e.id).toBeTruthy();
        replay(e.setup!,e.alg!);
      }
    });
  }
  for(const [name,walk] of Object.entries({cfop:CFOP_WALKTHROUGH,roux:ROUX_WALKTHROUGH,zz:ZZ_WALKTHROUGH,lbl:BEGINNER_WALKTHROUGH})) {
    it(name+" · "+walk.steps.length+" continuous walkthrough stages",()=>{
      let setup = walk.scramble;
      for(const step of walk.steps) {
        replay(setup,step.moves);
        setup += " "+step.moves;
      }
      expect(base.applyAlg(setup).experimentalIsSolved({ignorePuzzleOrientation:false,ignoreCenterOrientation:true})).toBe(true);
    });
  }
  it("exposes the seeded setups on every beginner stage in the original order",()=>{
    expect(buildMethodStages("lbl").map(s => [s.id,s.examples?.map(e=>e.setup)])).toEqual(
      BEGINNER_STAGES.map(s=>[s.id,s.situations.map(e=>e.setup)]));
  });
  it("matches the held beginner cases, including adjacent yellow and unaligned back headlights",()=>{
    const find=(id:string)=>BEGINNER_STAGES.flatMap(s=>s.situations).find(e=>e.id===id)!;
    const shape=find("lbl-yf-diag"), pos=find("lbl-pc-headlights");
    const facelets=(setup:string)=>projectCube(base.applyAlg(setup)).filter(s=>s.orbit==="CORNERS");
    expect(facelets(shape.setup).filter(s=>s.face==="U"&&s.color==="U").map(s=>[s.row,s.col]).sort()).toEqual([[0,2],[2,2]]);
    expect(facelets(pos.setup).filter(s=>s.face==="B"&&s.row===0).map(s=>s.color)).toEqual(["R","R"]);
    expect(base.applyAlg(pos.alg).patternData.CORNERS.pieces.filter((piece,i)=>piece!==i)).toHaveLength(3);
    for(const [id,expected] of [["lbl-pe-clockwise",[1,3,2,0]],["lbl-pe-counter",[3,0,2,1]]] as const)
      expect(base.applyAlg(find(id).setup).patternData.EDGES.pieces.slice(0,4)).toEqual(expected);
  });
  it("sets up the named ZZ pair correctly, not just a state that inverts",()=>{
    for(const [id,c,e] of [["zz-f2l-fr-basic",0,2],["zz-f2l-fr-connected",3,0],["zz-f2l-fr-edge-in-slot",0,8]] as const) {
      const ex=ZZ_F2L_CASES.find(ex=>ex.id===id)!;
      const start=base.applyAlg(ex.setup), {CORNERS,EDGES}=start.patternData;
      expect([CORNERS.pieces.indexOf(4),EDGES.pieces.indexOf(8)]).toEqual([c,e]);
      if(id==="zz-f2l-fr-connected") {
        for(const face of ["F","U"]) {
          const cells=projectCube(start).filter(s=>s.face===face);
          const corner=cells.find(s=>s.orbit==="CORNERS"&&s.location===c)!;
          const edge=cells.find(s=>s.orbit==="EDGES"&&s.location===e)!;
          expect(corner.color).toBe(edge.color);
        }
      }
      const end=start.applyAlg(ex.alg).patternData;
      expect([end.CORNERS.pieces[4],end.CORNERS.orientation[4],end.EDGES.pieces[8],end.EDGES.orientation[8]]).toEqual([4,0,8,0]);
    }
    const sune=ZZ_OCLL_CASES.find(s=>s.id==="zz-ocll-sune")!;
    expect(projectCube(base.applyAlg(sune.setup)).find(s=>s.orbit==="CORNERS"&&s.location===0&&s.color==="U")?.face).toBe("F");
  });
  it("identifies the actual cross swap and counts bad ZZ edges after each turn",()=>{
    const swap=CFOP_CROSS_GUIDE.examples.find(e=>e.id==="cross-adjacent-swap")!;
    expect(base.applyAlg(swap.setup).patternData.EDGES.pieces.slice(4,8)).toEqual([4,6,5,7]);
    for(const [id,counts] of [["zz-eo-6bad",[6,4,4,0]],["zz-eo-4bad-setup",[4,4,4,4,0]]] as const) {
      const e=ZZ_EOCROSS_EXAMPLES.find(e=>e.id===id)!;
      let p=base.applyAlg(e.setup);
      const actual=[p.patternData.EDGES.orientation.filter(Boolean).length];
      for(const move of e.moves.split(" ")) {
        p=p.applyAlg(move);actual.push(p.patternData.EDGES.orientation.filter(Boolean).length);
      }
      expect(actual).toEqual(counts);
    }
  });
});
