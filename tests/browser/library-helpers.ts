import type { Page } from '@playwright/test';
export async function allMethods(page:Page){
  if(await page.getByRole('button',{name:'All methods',exact:true}).count()) await page.getByRole('button',{name:'All methods',exact:true}).click();
  else if(await page.getByRole('button',{name:'CFOP',exact:true}).count()){
    await page.getByRole('button',{name:'CFOP',exact:true}).click();
    await page.getByRole('button',{name:'All methods',exact:true}).click();
  }
}
export async function openCollection(page:Page,family:'oll'|'pll'){
  await allMethods(page);
  await page.locator('.method-row').filter({has:page.getByText('CFOP',{exact:true})}).click();
  await page.getByRole('button',{name:new RegExp(`^Full ${family.toUpperCase()}`)}).click();
}
