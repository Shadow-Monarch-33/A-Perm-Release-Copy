import { openCollection } from "./library-helpers";
import {test,expect} from '@playwright/test';
test('pointer-focused Copy yields Space to timer; Tab-focused Copy performs its native action',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);await page.goto('/');const timer=page.locator('.timer-area');await expect(timer).toHaveAttribute('aria-disabled','false',{timeout:30000});
 const button=page.getByRole('button',{name:'Copy scramble',exact:true});await button.click();await expect(timer).toHaveAttribute('aria-disabled','false');
 await page.keyboard.down('Space');await expect(timer).toHaveClass(/arming|ready/);await expect(timer).toHaveClass(/ready/);await page.keyboard.up('Space');await expect(timer).toHaveClass(/running/);await page.keyboard.press('Space');await expect(timer).toHaveClass(/stopped/);
 await expect(timer).toHaveAttribute('aria-disabled','false');await button.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');await expect(button).toBeFocused();await page.evaluate(()=>navigator.clipboard.writeText('sentinel'));await page.keyboard.press('Space');await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe((await page.locator('.scramble-text').textContent())!);await expect(timer).toHaveClass(/stopped/);
});
async function ready(page:import('@playwright/test').Page){await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});}
async function start(page:import('@playwright/test').Page){await ready(page);await page.keyboard.down('Space');await expect(page.locator('.timer-area')).toHaveClass(/ready/);await page.keyboard.up('Space');await expect(page.locator('.timer-area')).toHaveClass(/running/);}
test('pointer settings close returns ownership; inspection uses only the timer surface',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 await page.goto('/');await ready(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('switch',{name:'Inspection enabled',exact:true}).click();await page.getByRole('button',{name:'Close settings'}).click();await page.keyboard.down('Space');await page.waitForTimeout(1550);await page.keyboard.up('Space');await expect(page.locator('.timer-area')).toHaveClass(/inspecting/);await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('switch',{name:'Inspection enabled',exact:true}).click();await page.getByRole('button',{name:'Close settings'}).click();await start(page);await page.keyboard.press('Space');await expect(page.getByRole('button',{name:'Toggle inspection'})).toHaveCount(0);await expect(page.getByRole('button',{name:'Start inspection',exact:true})).toHaveCount(0);
 await ready(page);await page.getByRole('button',{name:'Copy scramble',exact:true}).focus();await page.keyboard.press('Space');await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe((await page.locator('.scramble-text').textContent())!);await expect(page.locator('.timer-area')).toHaveClass(/stopped/);
});
test('post-solve actions dismiss only on success, preserve raw time and yield next Space',async({page})=>{
 await page.goto('/');await ready(page);await expect(page.locator('.post-solve-actions')).toHaveCount(0);
 for(const penalty of ['OK','+2','DNF']){
  await start(page);await page.keyboard.press('Space');await expect(page.locator('.post-solve-actions')).toBeVisible();await page.getByRole('button',{name:penalty,exact:true}).click();await expect(page.locator('.post-solve-actions')).toHaveCount(0);if(penalty==='DNF')await expect(page.getByTestId('timer-digits')).toHaveText('DNF');
 }
 await start(page);await page.keyboard.press('Space');await ready(page);await page.locator('summary').filter({hasText:'View scramble'}).first().click();await start(page);await expect(page.locator('.post-solve-actions')).toHaveCount(0);await page.keyboard.press('Escape');
});
test('cube preview is a 54-sticker net and timer does not load a 3D viewer',async({page})=>{
 const requests:string[]=[];page.on('request',r=>requests.push(r.url()));await page.goto('/');await ready(page);await page.getByText('Cube preview',{exact:true}).click();await expect(page.locator('.scramble-preview rect')).toHaveCount(54);expect(requests.some(url=>/twisty-dynamic-3d|CubeViewer-/.test(url))).toBe(false);
});
test('failed contextual edit keeps actions for retry and saves the same raw solve',async({page})=>{
 await page.goto('/');await start(page);await page.keyboard.press('Space');await ready(page);
 const raw=await page.getByTestId('timer-digits').textContent();
 await page.evaluate(()=>{const original=IDBObjectStore.prototype.put;Object.assign(window,{restorePut:()=>{IDBObjectStore.prototype.put=original;}});IDBObjectStore.prototype.put=function(){throw new DOMException('Quota','QuotaExceededError');};});
 await page.getByRole('button',{name:'+2',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Could not update');await expect(page.locator('.post-solve-actions')).toBeVisible();await expect(page.getByTestId('timer-digits')).toHaveText(raw!);
 await page.evaluate(()=>{(window as unknown as {restorePut:()=>void}).restorePut();});await page.getByRole('button',{name:'+2',exact:true}).click();await expect(page.locator('.post-solve-actions')).toHaveCount(0);await expect(page.getByTestId('timer-digits')).toContainText('+');
});
test('PB includes older hidden history, statistics persist and clear honestly',async({page})=>{
 await page.goto('/');await ready(page);await page.evaluate(async()=>{await new Promise<void>((resolve,reject)=>{const r=indexedDB.open('cubelab',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('solves','readwrite');for(let i=0;i<26;i++)tx.objectStore('solves').put({id:`stat-${i}`,duration:i===25?1000:10000,scramble:'R U',completedAt:Date.now()-i*1000});tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};});});await page.reload();
 await expect(page.locator('.timer-statistics dd')).toHaveText(['10.00','10.00','1.00']);await expect(page.locator('.solve-list>li')).toHaveCount(20);
 await page.getByRole('button',{name:'Clear history',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Clear history',exact:true}).click();await expect(page.locator('.timer-statistics dd')).toHaveText(['—','—','—']);
});
test('timer visual matrix, preview, settings and post-solve state captures',async({browser})=>{
 test.setTimeout(120000);
 for(const theme of ['light','dark'] as const){
  const context=await browser.newContext({colorScheme:theme,viewport:{width:1440,height:900}});const page=await context.newPage();await page.goto('/');await ready(page);
  const capture=async(name:string,width:number)=>{await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`outputs/phase4c/${name}-${theme}-${width}.png`,fullPage:true});};
  for(const width of [360,390,768,1280,1440])await capture('idle',width);
  await page.getByText('Cube preview',{exact:true}).click();await expect(page.locator('.scramble-preview rect')).toHaveCount(54);await capture('preview',1440);await page.getByText('Cube preview',{exact:true}).click();
  await page.clock.install();await page.locator('.timer-area').focus();await page.keyboard.down('Space');await page.clock.runFor(100);await capture('arming',1440);await page.clock.runFor(250);await page.keyboard.up('Space');await page.clock.runFor(12340);await capture('running',1440);await page.keyboard.press('Space');await expect(page.locator('.post-solve-actions')).toBeVisible();await capture('completed',1440);await capture('completed',390);
  await page.getByRole('button',{name:'+2',exact:true}).click();await expect(page.locator('.post-solve-actions')).toHaveCount(0);await capture('penalty-selected',390);
  await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('switch',{name:'Inspection enabled',exact:true}).click();await capture('settings',390);await page.getByRole('button',{name:'Close settings'}).click();await page.clock.runFor(400);await page.keyboard.down('Space');await page.clock.runFor(1500);await page.keyboard.up('Space');await page.clock.runFor(8000);await capture('inspection',390);await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Algorithms',exact:true}).last().click();await expect(page.locator('.method-columns')).toBeVisible();await capture('algorithms',1440);await context.close();
 }
});
test('New Scramble, Timer navigation and history modal return pointer Space ownership',async({page})=>{
 await page.goto('/');await ready(page);
 await page.getByRole('button',{name:'New scramble',exact:true}).click();await start(page);await page.keyboard.press('Space');await ready(page);
 await page.getByRole('button',{name:'Timer',exact:true}).first().click();await start(page);await page.keyboard.press('Space');await ready(page);
 await page.getByRole('button',{name:/Delete solve/}).first().click();await page.getByRole('button',{name:'Keep solve',exact:true}).click();await start(page);await page.keyboard.press('Space');await ready(page);
 const size=await page.getByTestId('timer-digits').evaluate(el=>getComputedStyle(el).fontSize);await page.getByRole('button',{name:'+2',exact:true}).click();await expect(page.locator('.post-solve-actions')).toHaveCount(0);expect(await page.getByTestId('timer-digits').evaluate(el=>getComputedStyle(el).fontSize)).toBe(size);
});
test('algorithm search accepts spaces and focused playback Space keeps timer idle',async({page})=>{
 await page.goto('/');await ready(page);await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await page.getByRole('searchbox').fill('R');await page.keyboard.press('Space');await page.keyboard.type('U');await expect(page.getByRole('searchbox')).toHaveValue('R U');
 await page.getByRole('searchbox').fill('');await openCollection(page, "oll");await page.getByRole('button',{name:'Open OLL 27',exact:true}).click();const play=page.getByRole('button',{name:'Play',exact:true});await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});await play.focus();await page.keyboard.press('Space');await expect(page.locator('.viewer-status')).toContainText('Playing');await expect(page.locator('.timer-area')).toHaveClass(/idle/);
});
