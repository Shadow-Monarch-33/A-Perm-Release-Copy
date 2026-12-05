import type { Locator } from "@playwright/test";

export async function chooseOption(control: Locator, value: string | { index: number }) {
  const trigger = control.and(control.page().getByRole("combobox"));
  await trigger.click();
  const id = await trigger.getAttribute("aria-controls");
  if (!id) throw new Error("Choice picker did not open");
  const list = control.page().locator(`[id="${id}"]`);
  const option = typeof value === "string" ? list.locator(`[role="option"][data-value=${JSON.stringify(value)}]`) : list.getByRole("option").nth(value.index);
  await option.click();
}
