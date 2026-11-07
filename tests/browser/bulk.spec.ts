import {test,expect} from '@playwright/test';
import {openCollection} from './library-helpers';
test('curated stages, alternatives and exact setups work without timer or favorite regressions',async({page})=>{
 test.setTimeout(60000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();
 await page.locator('.method-row').filter({has:page.getByText('CFOP',{exact:true})}).click();await page.getByRole('button',{name:/F2L · front-right slot/}).click();
 await expect(page.locator('.case-tile')).toHaveCount(41);await expect(page.locator('.case-tile svg').first()).toHaveAttribute('aria-label',/yellow U, white D/);
 await page.screenshot({path:'outputs/bulk/f2l-desktop.png'});
 await page.locator('.case-tile').first().click();await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});
 await page.getByLabel('Algorithm alternative').selectOption({index:1});const notation=await page.getByTestId('algorithm-notation').textContent();await page.getByRole('button',{name:'Copy algorithm',exact:true}).click();await expect(page.getByRole('button',{name:'Copy algorithm',exact:true})).toContainText('Copied');expect(notation?.length).toBeGreaterThan(0);
 await expect(page.locator('twisty-player')).toHaveCount(1);await expect(page.locator('.viewer-status')).toContainText('Starting case',{timeout:15000});await page.getByLabel('Playback speed').selectOption('2');await page.getByRole('button',{name:'Play',exact:true}).click();await expect(page.locator('.viewer-status')).toContainText('Pair inserted',{timeout:15000});
 await page.getByRole('button',{name:/Add .* to favorites/}).click();await page.reload();await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();
 await openCollection(page,'pll');await page.getByRole('button',{name:'Open T PLL',exact:true}).click();await expect(page.getByLabel('Algorithm alternative')).toBeVisible();const primary=await page.getByTestId('algorithm-notation').textContent();await page.getByLabel('Algorithm alternative').selectOption({index:1});expect(await page.getByTestId('algorithm-notation').textContent()).not.toBe(primary);await expect(page.locator('.timer-area')).toHaveClass(/idle/);expect(errors).toEqual([]);
});
test('Roux and ZZ show only checked subsets with comfortable mobile detail',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();
 await page.locator('.method-row').filter({has:page.getByText('Roux',{exact:true})}).click();await page.getByRole('button',{name:/CMLL · 23 checked cases/}).click();await expect(page.locator('.case-tile')).toHaveCount(23);await page.getByRole('button',{name:'Back to method',exact:true}).click();await page.getByRole('button',{name:'All methods',exact:true}).click();
 await page.locator('.method-row').filter({has:page.getByText('ZZ',{exact:true})}).click();await page.getByRole('button',{name:/COLL · 42 checked cases/}).click();await expect(page.locator('.case-tile')).toHaveCount(42);await page.locator('.case-tile').first().click();await expect(page.getByLabel('Algorithm alternative')).toBeVisible();await page.screenshot({path:'outputs/bulk/coll-mobile.png',fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
