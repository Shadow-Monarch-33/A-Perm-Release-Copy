import {test,expect} from '@playwright/test';
test('integrated sidebar control and persistent history remain functional on Algorithms',async({page})=>{
 await page.goto('/');await expect(page.locator('.timer-area')).toHaveAttribute('aria-disabled','false',{timeout:30000});
 await expect(page.locator('.sidebar-header').getByRole('button',{name:'Collapse sidebar',exact:true})).toBeVisible();await expect(page.locator('.topbar .sidebar-toggle')).toHaveCount(0);
 await page.keyboard.down('Space');await expect(page.locator('.timer-area')).toHaveClass(/ready/);await page.keyboard.up('Space');await page.keyboard.press('Space');await expect(page.locator('.solve-list>li')).toHaveCount(1);
 await page.getByRole('button',{name:'Algorithms',exact:true}).first().click();await expect(page.locator('.sidebar-history .history')).toBeVisible();
 await page.locator('.solve-list summary').click();await page.keyboard.press('Space');await expect(page.locator('.timer-area')).toHaveClass(/stopped/);
 await page.getByRole('button',{name:/Delete solve/}).click();await page.getByRole('button',{name:'Keep solve',exact:true}).click();await expect(page.locator('.solve-list>li')).toHaveCount(1);
});
