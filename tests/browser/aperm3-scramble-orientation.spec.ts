import { expect, test } from "@playwright/test";
import { scrambleStickers } from "../../src/core/cubePreview";

for (const event of ["3×3×3", "3×3 OH"]) test(`Solve ${event}: 3D and 2D apply the latest scramble from white up and green front`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/solve");
  if (event === "3×3 OH") {
    await page.getByRole("button", { name: /^Select puzzle/ }).click();
    await page.getByRole("option", { name: event, exact: true }).click();
  }
  const notation = page.getByTestId("v3-scramble-text");
  await expect(notation).toHaveText(/^(?:[URFDLB][2']?(?:\s+|$)){2,}$/, { timeout: 20000 });
  const scramble = (await notation.textContent())!.trim();
  await page.getByRole("button", { name: "New scramble" }).click();
  await expect(notation).not.toHaveText(scramble);
  await expect(notation).toHaveText(/^(?:[URFDLB][2']?(?:\s+|$)){2,}$/);
  const expected = await scrambleStickers((await notation.textContent())!.trim(), true);
  const faces = ["U", "R", "F", "D", "L", "B"];
  const expectedFaces = Object.fromEntries(faces.map((face) => [
    face,
    expected.filter((s) => s.face === face).sort((a, b) => a.row - b.row || a.col - b.col)
      .map((s) => s.color).join(""),
  ]));
  const read3D = () => page.getByTestId("v3-living-cube").locator(".v3-cube-face").evaluateAll((elements) =>
    Object.fromEntries(elements.map((face) => [
      [...face.classList].find((name) => name.startsWith("v3-face-"))!.slice(-1),
      [...face.querySelectorAll<HTMLElement>(".v3-sticker")].map((s) => s.dataset.color).join(""),
    ])),
  );
  await expect.poll(read3D).toEqual(expectedFaces);
  const rendered = await read3D();
  expect([rendered.U[4], rendered.F[4], rendered.R[4]]).toEqual(["D", "F", "R"]);

  await page.getByRole("button", { name: "Switch to flat 2D net" }).click();
  const net = page.getByRole("img", { name: /white U, yellow D, green F, red R/ });
  await expect(net).toBeVisible();
  const actual2D = await net.locator("rect[data-face]").evaluateAll((elements, orderedFaces) =>
    Object.fromEntries(orderedFaces.map((face) => [
      face,
      elements.filter((el) => el.getAttribute("data-face") === face)
        .sort((a, b) => Number(a.getAttribute("y")) - Number(b.getAttribute("y"))
          || Number(a.getAttribute("x")) - Number(b.getAttribute("x")))
        .map((el) => el.getAttribute("data-color")).join(""),
    ])), faces,
  );
  expect(actual2D).toEqual(rendered);
});
