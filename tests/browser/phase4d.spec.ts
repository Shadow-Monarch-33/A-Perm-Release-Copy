import {test,expect} from '@playwright/test';
import {openCollection} from './library-helpers';
test('method-first hierarchy exposes only real CFOP collections and contextual back paths',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();
 await expect(page.locator('.method-row')).toHaveCount(15);
 await expect(page.getByRole('button',{name:/Method explorer|Case library|Browse OLL|Browse PLL/})).toHaveCount(0);
 await expect(page.getByText('Your last-layer library',{exact:true})).toHaveCount(0);
 await page.locator('.method-row').filter({has:page.getByText('Belt',{exact:true})}).click();
 await expect(page.locator('.stage-list>li')).toHaveCount(4);
 await expect(page.locator('.stage-list')).toContainText('parity');
 await expect(page.locator('.stage-list button')).toHaveCount(0);
 await expect(page.locator('.method-resources')).toHaveCount(0);
 await page.getByRole('button',{name:'All methods',exact:true}).click();
 await openCollection(page,'oll');await page.getByLabel('Case subgroup').selectOption('Cross');
 await page.getByRole('button',{name:'Open OLL 27',exact:true}).click();
 await page.getByRole('button',{name:'OLL cases',exact:true}).click();
 await expect(page.getByLabel('Case subgroup')).toHaveValue('Cross');await expect(page.locator('.case-tile')).toHaveCount(7);
 await page.getByRole('button',{name:'CFOP',exact:true}).click();
 await expect(page.locator('.method-intro h2')).toHaveText('CFOP');
 await page.getByRole('button',{name:'2-Look PLL',exact:true}).click();
 await page.getByRole('button',{name:'2. Permute edges',exact:true}).click();
 await page.getByRole('button',{name:'Open Ua-perm',exact:true}).click();
 await page.getByRole('button',{name:'2-Look PLL · Permute edges',exact:true}).click();
 await expect(page.getByRole('button',{name:'2. Permute edges',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.case-tile')).toHaveCount(4);
});
test('all method overviews preserve ordered stages without unsupported collection actions',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();
 const count=await page.locator('.method-row').count();
 for(let i=0;i<count;i++){
  const title=await page.locator('.method-row strong').nth(i).textContent();await page.locator('.method-row').nth(i).click();
  expect(await page.locator('.stage-list>li').count()).toBeGreaterThan(0);
  await expect(page.getByRole('heading',{name:'References',exact:true})).toHaveCount(0);
  await expect(page.locator('.stage-list button')).toHaveCount(title==='CFOP'?5:title==='Roux'||title==='ZZ'?1:0);
  await page.getByRole('button',{name:'All methods',exact:true}).click();
 }
});
test('sidebar reversal, persistence, active timer and keyboard ownership stay independent',async({page})=>{
 await page.goto('/');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});
 const workspace=page.locator('.workspace');const expanded=(await workspace.boundingBox())!.width;
 await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();await expect(page.locator('.app-shell')).toHaveClass(/sidebar-collapsed/);
 await expect(page.locator('.sidebar-history')).toBeHidden();await page.waitForTimeout(250);expect((await workspace.boundingBox())!.width).toBeGreaterThan(expanded+150);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();
 await page.waitForTimeout(250);await expect(page.getByRole('button',{name:'Expand sidebar',exact:true})).toHaveAttribute('aria-expanded','false');
 await page.reload();await expect(page.locator('.app-shell')).toHaveClass(/sidebar-collapsed/);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).focus();await page.keyboard.press('Space');
 await expect(page.locator('.app-shell')).not.toHaveClass(/sidebar-collapsed/);await expect(page.locator('.timer-area')).toHaveClass(/idle/);
 await page.getByRole('button',{name:'Copy scramble',exact:true}).click();await page.keyboard.down('Space');await expect(page.locator('.timer-area')).toHaveClass(/ready/);await page.keyboard.up('Space');
 await page.getByRole('button',{name:'Collapse sidebar',exact:true}).dispatchEvent('click');await expect(page.locator('.timer-area')).toHaveClass(/running/);await expect(page.getByRole('button',{name:'Algorithms',exact:true}).first()).toBeDisabled();
 await page.keyboard.press('Space');await expect(page.locator('.post-solve-actions')).toBeVisible();await expect(page.locator('.solve-list>li')).toHaveCount(1);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();await expect(page.locator('.sidebar-history .solve-list>li')).toBeVisible();
});
test('history moves intact between desktop and phone including an open confirmation',async({page})=>{
 await page.goto('/');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});
 await page.keyboard.down('Space');await expect(page.locator('.timer-area')).toHaveClass(/ready/);await page.keyboard.up('Space');await page.keyboard.press('Space');await expect(page.locator('.sidebar-history .solve-list>li')).toHaveCount(1);
 await page.locator('.solve-list summary').click();await page.getByRole('button',{name:/Delete solve/}).click();
 await page.setViewportSize({width:390,height:667});await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Keep solve',exact:true}).click();
 await expect(page.locator('.mobile-history .solve-list>li')).toBeVisible();await expect(page.locator('.solve-list details')).toHaveAttribute('open','');
 await page.getByRole('button',{name:'Clear history',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Clear history',exact:true}).click();await expect(page.locator('.history .empty')).toHaveText('No solves yet');
 await page.locator('.timer-area').focus();await page.keyboard.down('Space');await expect(page.locator('.timer-area')).toHaveClass(/ready/);await page.keyboard.up('Space');await page.keyboard.press('Space');await expect(page.locator('.mobile-history .solve-list>li')).toHaveCount(1);
});
test('Phase 4D visual matrix covers short phones, sidebar transitions and all navigation surfaces',async({browser})=>{
 test.setTimeout(120000);
 for(const theme of ['light','dark'] as const){
  const context=await browser.newContext({colorScheme:theme,viewport:{width:1440,height:900}});const page=await context.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});
  const capture=async(name:string,width=1440,height=900)=>{await page.setViewportSize({width,height});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(240);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`outputs/phase4d/${name}-${theme}-${width}.png`,fullPage:true});};
  for(const width of [360,390,768,1280,1440])await capture('timer-expanded',width,width<=390?667:900);
  await page.getByText('Cube preview',{exact:true}).click();await expect(page.locator('.scramble-preview rect')).toHaveCount(54);await capture('preview');
  const preview=(await page.locator('.scramble-preview-disclosure').boundingBox())!,digits=(await page.getByTestId('timer-digits').boundingBox())!;expect(preview.x).toBeGreaterThan(digits.x+digits.width);expect(preview.y).toBeGreaterThan(digits.y);
  await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();await page.waitForTimeout(70);await page.screenshot({path:`outputs/phase4d/sidebar-transition-${theme}.png`});await capture('timer-collapsed');
  await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();await page.getByText('Cube preview',{exact:true}).click();
  await page.evaluate(async()=>{await new Promise<void>((resolve,reject)=>{const r=indexedDB.open('cubelab',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('solves','readwrite');for(let i=0;i<26;i++)tx.objectStore('solves').put({id:`layout-${i}`,duration:12340+i*150,scramble:'R U',completedAt:Date.now()-i*1000});tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};});});await page.reload();await expect(page.locator('.solve-list>li')).toHaveCount(20);
  await capture('history');expect(await page.locator('.sidebar-history .solve-list').evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  await capture('history',390,667);await page.getByRole('button',{name:'Algorithms',exact:true}).last().click();await capture('methods',390,667);await capture('methods');
  await page.locator('.method-row').filter({has:page.getByText('Belt',{exact:true})}).click();await capture('belt');await capture('belt',390,667);await page.getByRole('button',{name:'All methods',exact:true}).click();
  await page.locator('.method-row').filter({has:page.getByText('CFOP',{exact:true})}).click();await capture('cfop');await capture('cfop',390,667);
  await page.getByRole('button',{name:/^Full OLL/}).click();await capture('oll',390,667);await capture('oll');await page.getByLabel('Algorithm family').selectOption('pll');await capture('pll');
  await page.getByLabel('Learning variant').selectOption('two');await capture('two-pll');await page.getByLabel('Algorithm family').selectOption('oll');await capture('two-oll');
  await page.getByRole('button',{name:'Open Line',exact:true}).click();await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});await capture('case');await capture('case',390,667);
  await page.getByRole('button',{name:'Settings',exact:true}).click();await capture('settings',390,667);await page.getByRole('button',{name:'Close settings',exact:true}).click();
  expect(errors).toEqual([]);await context.close();
 }
});
test('reduced-motion and keyboard sidebar changes have no layout animation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();
 expect(await page.locator('.app-shell').evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
 await page.emulateMedia({reducedMotion:'no-preference'});await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');await expect(page.getByRole('button',{name:'Expand sidebar',exact:true})).toBeFocused();await page.keyboard.press('Space');
 expect(await page.locator('.app-shell').evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
});
