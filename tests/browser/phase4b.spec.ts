import { openCollection } from "./library-helpers";
import { test, expect, type Page } from "@playwright/test";
import { twoLookStages, roleCase } from "../../src/algorithms/twoLook";
async function library(page:Page,family="oll"){
 await page.goto('/');await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await openCollection(page, family as 'oll'|'pll');await page.getByLabel('Learning variant').selectOption('two');
}
async function cubeState(page:Page){return page.locator('twisty-player').evaluate(async(el)=>{
 const p=el as HTMLElement & {experimentalModel:{currentPattern:{get:()=>Promise<{patternData:Record<string,{pieces:number[];orientation:number[]}>;experimentalIsSolved:(opts:unknown)=>boolean}>};detailedTimelineInfo:{get:()=>Promise<{timestamp:number}>}}};const s=await p.experimentalModel.currentPattern.get();return {data:s.patternData,solved:s.experimentalIsSolved({ignorePuzzleOrientation:false,ignoreCenterOrientation:true}),time:(await p.experimentalModel.detailedTimelineInfo.get()).timestamp};
});}
async function ready(page:Page){await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});}
test('CFOP two-look links, stage counts, search, skip guidance and full collections stay distinct',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await page.locator('.method-row').filter({has:page.getByText('CFOP',{exact:true})}).click();await page.getByRole('button',{name:/3\. OLL/}).click();await page.getByRole('tab',{name:/2-Look OLL/}).click();
 await expect(page.getByLabel('Learning variant')).toHaveValue('two');await expect(page.locator('.case-tile')).toHaveCount(3);await expect(page.locator('.stage-summary')).toContainText('Skip to Orient corners');
 await page.getByRole('button',{name:'2. Orient corners'}).click();await expect(page.locator('.case-tile')).toHaveCount(7);
 for(const query of ['27','OLL 27','Sune']){await page.getByRole('searchbox').fill(query);await expect(page.locator('.case-tile')).toHaveCount(1);await expect(page.locator('.case-tile')).toContainText('Sune');}
 await page.getByRole('searchbox').fill('');await page.getByLabel('Learning variant').selectOption('full');await expect(page.locator('.case-tile')).toHaveCount(57);
 await page.getByLabel('Algorithm family').selectOption('pll');await expect(page.locator('.case-tile')).toHaveCount(21);await page.getByLabel('Learning variant').selectOption('two');await expect(page.locator('.case-tile')).toHaveCount(2);
 await page.getByRole('button',{name:'2. Permute edges'}).click();await expect(page.locator('.case-tile')).toHaveCount(4);await expect(page.locator('.stage-summary')).toContainText('Align the solved corners');
 await page.getByRole('searchbox').fill('nonsense');await expect(page.locator('.library-empty')).toContainText('No matching cases');await page.getByRole('button',{name:'Reset filters'}).click();await expect(page.locator('.case-tile')).toHaveCount(4);
 await page.getByRole('button',{name:'Open Ua-perm',exact:true}).click();await page.getByRole('button',{name:'Next case'}).click();await expect(page.locator('.case-detail-heading h2')).toHaveText('Ub-perm');await page.getByRole('button',{name:'Previous case'}).click();await expect(page.locator('.case-detail-heading h2')).toHaveText('Ua-perm');
});
test('shared favorites preserve old IDs, EO clipboard and keyboard focus isolation',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.addInitScript(()=>{if(!localStorage.getItem('4b-init')){localStorage.setItem('cubelab-algorithm-favorites',JSON.stringify({version:1,caseIds:['pll-t','oll-27']}));localStorage.setItem('4b-init','yes');}});
 await library(page);await page.getByRole('button',{name:'Open Line',exact:true}).click();await page.getByRole('button',{name:'Add OLL 45 to favorites'}).click();await page.getByRole('button',{name:'Copy algorithm'}).click();expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe("F R U R' U' F'");
 await page.getByRole('button',{name:'Copy algorithm'}).focus();await page.keyboard.press('Space');await expect(page.locator('.timer-area')).toHaveClass(/idle/);
 await page.getByRole('button',{name:'2-Look OLL · Orient edges',exact:true}).click();await page.getByLabel('Learning variant').selectOption('full');await page.getByRole('button',{name:'Favorites',exact:true}).click();await expect(page.locator('.case-tile')).toHaveCount(2);await page.reload();
 await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await openCollection(page, "oll");await page.getByRole('button',{name:'Favorites',exact:true}).click();await expect(page.locator('.case-tile')).toHaveCount(2);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('cubelab-algorithm-favorites')!).caseIds)).toEqual(['pll-t','oll-27','oll-45']);
});
test('all four stage viewers match case state and show the proper partial or final goal',async({page})=>{
 test.setTimeout(90000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await library(page);
 for(const stage of twoLookStages){
  if(stage.familyId==='pll'&&stage.id==='cp')await page.getByLabel('Algorithm family').selectOption('pll');
  await page.getByRole('button',{name:`${stage.id==='co'||stage.id==='ep'?2:1}. ${stage.name}`,exact:true}).click();const role=stage.roles[stage.id==='eo'?1:0],entry=roleCase(role);
  await page.getByRole('button',{name:`Open ${role.name}`,exact:true}).click();await ready(page);await expect(page.locator('twisty-player')).toHaveCount(1);await expect(page.getByRole('searchbox')).toHaveCount(0);
  const start=await cubeState(page);expect(start.data.CORNERS.pieces.slice(0,4)).toEqual(entry.corners);expect(start.data.EDGES.pieces.slice(0,4)).toEqual(entry.edges);expect(start.time).toBe(0);
  await page.getByLabel('Playback speed').selectOption('2');await page.getByRole('button',{name:'Play',exact:true}).click();await expect.poll(async()=> (await cubeState(page)).time).toBeGreaterThan(0);await page.getByRole('button',{name:'Pause',exact:true}).click();await page.waitForTimeout(80);const time=(await cubeState(page)).time;await page.waitForTimeout(80);expect((await cubeState(page)).time).toBe(time);
  await page.getByRole('button',{name:'Reset',exact:true}).click();await expect.poll(async()=>(await cubeState(page)).data).toEqual(start.data);await page.getByRole('button',{name:'Replay',exact:true}).click();await expect(page.locator('.viewer-status')).toHaveText(stage.goal,{timeout:20000});
  const end=await cubeState(page);expect(end.data.CORNERS.pieces.slice(4)).toEqual([4,5,6,7]);expect(end.data.EDGES.pieces.slice(4)).toEqual([4,5,6,7,8,9,10,11]);
  if(stage.id==='eo'){expect(end.data.EDGES.orientation.every(n=>n===0)).toBe(true);expect(end.data.CORNERS.orientation.some(n=>n!==0)).toBe(true);}
  if(stage.id==='cp'){expect(end.data.CORNERS.pieces.slice(0,4)).toEqual([0,1,2,3]);expect(end.solved).toBe(false);}
  if(stage.id==='co')expect(end.solved).toBe(false);if(stage.id==='ep')expect(end.solved).toBe(true);
  await page.getByRole('button',{name:`2-Look ${stage.familyId.toUpperCase()} · ${stage.name}`,exact:true}).click();
 }
 expect(errors).toEqual([]);
});
test('two-look mobile touch navigation and diagram masks preserve the real geometry',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await library(page);await page.getByRole('button',{name:'Open L-shape',exact:true}).tap();await ready(page);
 const top=page.locator('.recognition-diagram svg > rect').filter({hasNot:page.locator('nothing')});expect(await top.count()).toBe(21);
 await expect(page.locator('.recognition-diagram svg')).toHaveAttribute('aria-label',/yellow up, white down/);await page.getByRole('button',{name:'2-Look OLL · Orient edges',exact:true}).tap();await page.getByRole('button',{name:'2. Orient corners'}).tap();await expect(page.locator('.case-tile')).toHaveCount(7);
 await page.getByRole('button',{name:'Timer',exact:true}).last().tap();await expect(page.locator('.timer-area')).toHaveClass(/idle/);await context.close();
});
test('two-look visual matrix captures grids, details and intermediate goals in both themes',async({page})=>{
 test.setTimeout(120000);await library(page);
 for(const theme of ['light','dark']){
  if(theme==='dark')await page.getByRole('button',{name:'Switch to dark theme'}).click();
  for(const family of ['oll','pll']){
   await page.getByLabel('Algorithm family').selectOption(family);
   const stage=twoLookStages.find(s=>s.familyId===family)!;const role=stage.roles[family==='oll'?1:0];
   for(const width of [360,390,768,1280,1440]){
    await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:`outputs/phase4b/${family}-${theme}-${width}.png`,fullPage:true});
   }
   await page.getByRole('button',{name:`Open ${role.name}`,exact:true}).click();await ready(page);
   for(const width of [360,390,768,1280,1440]){
    await page.setViewportSize({width,height:900});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width===390||width===1440)await page.screenshot({path:`outputs/phase4b/${family}-detail-${theme}-${width}.png`,fullPage:true});
   }
   await page.getByLabel('Playback speed').selectOption('2');await page.getByRole('button',{name:'Play',exact:true}).click();await expect(page.locator('.viewer-status')).toHaveText(stage.goal,{timeout:15000});
   if(theme==='light')for(const width of [390,1440]){await page.setViewportSize({width,height:900});await page.waitForTimeout(150);await page.screenshot({path:`outputs/phase4b/${family}-intermediate-${width}.png`,fullPage:true});}
   await page.getByRole('button',{name:`2-Look ${family.toUpperCase()} · ${stage.name}`,exact:true}).click();
   if(theme==='light'){
    const next=twoLookStages.find(s=>s.familyId===family&&s!==stage)!;await page.getByRole('button',{name:`2. ${next.name}`,exact:true}).click();
    for(const width of [390,1440]){await page.setViewportSize({width,height:900});await page.waitForTimeout(150);await page.screenshot({path:`outputs/phase4b/${family}-second-stage-${width}.png`,fullPage:true});}
    await page.getByRole('button',{name:`1. ${stage.name}`,exact:true}).click();
   }
  }
 }
});
