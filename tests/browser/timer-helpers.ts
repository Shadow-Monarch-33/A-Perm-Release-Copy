import {type Page} from '@playwright/test';
export async function toggleInspection(page:Page){
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('switch',{name:'Inspection enabled',exact:true}).click();
 await page.getByRole('button',{name:'Close settings'}).click();
}
export async function lastPenalty(page:Page){
 const details=page.locator('.solve-list details').first();
 if(await details.getAttribute('open')===null)await details.locator('summary').click();
 return details.getByRole('combobox');
}
