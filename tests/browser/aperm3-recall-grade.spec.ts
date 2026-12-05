import { expect, test, type Page } from "@playwright/test";
import { newSession, type Session } from "../../src/practice/session";

async function current(page: Page): Promise<Session> {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open("cubelab-practice");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const rows = db.transaction("sessions").objectStore("sessions").getAll();
      rows.onsuccess = () => { db.close(); resolve(rows.result.find(s => s.config.mode === "recall")); };
    };
  }));
}

test("Recall simulates typed moves on the displayed cube and persists exactly one automatic grade", async ({ page }) => {
  await page.goto("/#/train");
  const seeded = newSession({mode:"recall",collectionId:"full-pll",eligibleIds:["pll-h"],length:null});
  seeded.question!.auf = 1;
  await page.evaluate((s) => new Promise<void>((resolve,reject) => {
    const open = indexedDB.open("cubelab-practice", 1);
    open.onupgradeneeded = () => { open.result.createObjectStore("sessions",{keyPath:"id"}); open.result.createObjectStore("meta"); };
    open.onsuccess = () => { const db=open.result; const tx=db.transaction(["sessions","meta"],"readwrite");
      tx.objectStore("sessions").put(s);tx.objectStore("meta").put(s.id,"latest");
      tx.oncomplete=()=>{db.close();resolve();}; tx.onerror=()=>reject(tx.error); };
  }), seeded);
  await page.goto("/#/train/recall?collection=pll");
  const input = page.getByTestId("v3-recall-input");
  await expect(input).toBeVisible();
  const check = page.getByTestId("v3-recall-check-btn");
  await expect(check).toBeDisabled();
  await input.fill("Q"); await input.press("Enter");
  await expect(page.getByRole("alert").filter({hasText:"Nothing was scored"})).toBeVisible();
  expect((await current(page)).attempts).toHaveLength(0);
  // A wide-turn H-perm, rather than the saved M-slice algorithm. Pre-AUF is
  // required by the displayed presentation; the final y' is just a regrip.
  await input.fill("U' (Rw2 R2) U (Rw2 R2) U2 (Rw2 R2) U (Rw2 R2) y'");
  expect((await current(page)).attempts).toHaveLength(0);
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(page.getByRole("status").filter({hasText:"Previous case: correct"})).toBeVisible();
  let s=await current(page);
  expect(s.question!.ordinal).toBe(2);
  expect(s.attempts).toHaveLength(1);
  expect(s.attempts[0]).toMatchObject({gradedBy:"cube",assessment:"got",revealed:false,auf:1});
  await input.fill("R"); await check.click();
  await expect(page.getByTestId("v3-recall-verdict")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("v3-recall-verdict")).toBeVisible();
  await page.getByRole("button",{name:"Next Case"}).click();
  await expect(check).toBeVisible();
  s=await current(page);
  expect(s.attempts.map(a => a.mode === "recall" && a.assessment)).toEqual(["got","missed"]);
  expect(s.question!.ordinal).toBe(3);
});
