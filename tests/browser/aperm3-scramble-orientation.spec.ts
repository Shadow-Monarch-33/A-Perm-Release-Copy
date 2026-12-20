import { expect, test, type Locator, type Page } from "@playwright/test";
import { startLocalMultiplayerServer } from "../../worker/src/localDevServer";
import { independentStickers } from "../fixtures/independentCube";

const faces = ["U", "R", "F", "D", "L", "B"];
const expectedFaces = (scramble: string) => Object.fromEntries(faces.map(face => [
  face, independentStickers(scramble).filter(s => s.face === face).map(s => s.color).join(""),
]));
const read3D = (page: Page) => page.getByTestId("v3-living-cube").locator(".v3-cube-face").evaluateAll(elements =>
  Object.fromEntries(elements.map(face => [
    [...face.classList].find(name => name.startsWith("v3-face-"))!.slice(-1),
    [...face.querySelectorAll<HTMLElement>(".v3-sticker")].map(s => s.dataset.color).join(""),
  ])),
);
const read2D = (net: Locator) => net.locator("rect[data-face]").evaluateAll((elements, orderedFaces) =>
  Object.fromEntries(orderedFaces.map(face => [
    face, elements.filter(el => el.getAttribute("data-face") === face)
      .sort((a, b) => Number(a.getAttribute("y")) - Number(b.getAttribute("y"))
        || Number(a.getAttribute("x")) - Number(b.getAttribute("x")))
      .map(el => el.getAttribute("data-color")).join(""),
  ])), faces,
);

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
  const expected = expectedFaces((await notation.textContent())!.trim());
  await expect.poll(() => read3D(page)).toEqual(expected);
  const rendered = await read3D(page);
  expect([rendered.U[4], rendered.F[4], rendered.R[4]]).toEqual(["D", "F", "R"]);

  await page.getByRole("button", { name: "Switch to flat 2D net" }).click();
  const net = page.getByRole("img", { name: /white U, yellow D, green F, red R/ });
  await expect(net).toBeVisible();
  const actual2D = await read2D(net);
  expect(actual2D).toEqual(rendered);
});


test("the Timer PB pulse never replaces next-scramble stickers with a solved cube", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/solve");
  const notation = page.getByTestId("v3-scramble-text");
  await expect(notation).toHaveText(/^(?:[URFDLB][2']?(?:\s+|$)){2,}$/, { timeout: 20_000 });
  const original = (await notation.textContent())!.trim();

  const timer = page.locator("#timer");
  await timer.focus();
  await page.keyboard.down("Space");
  await page.clock.runFor(400);
  await expect(timer).toHaveClass(/\bready\b/);
  await page.keyboard.up("Space");
  await expect(timer).toHaveClass(/\brunning\b/);
  await page.clock.pauseAt(new Date(Date.now() + 3500));
  await page.keyboard.press("Space");

  await expect(notation).not.toHaveText(original);
  await expect(notation).toHaveText(/^(?:[URFDLB][2']?(?:\s+|$)){2,}$/);
  await expect(page.getByTestId("v3-tactile-cube")).toHaveClass(/is-pb-snap/);
  await expect.poll(() => read3D(page)).toEqual(expectedFaces((await notation.textContent())!.trim()));
});

test("a real two-player Battle displays the white-up, green-front scramble on desktop and mobile", async ({ browser }) => {
  const port = Number(process.env.MP_PORT ?? 6003);
  const existing = await fetch(`http://127.0.0.1:${port}/api/health`).then(r => r.ok).catch(() => false);
  const server = existing ? null : await startLocalMultiplayerServer(port);
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const host = await desktop.newPage();
  const guest = await phone.newPage();
  try {
    await host.goto("/#/race/battle");
    await host.getByTestId("mp-create-btn").click();
    const room = (await host.getByTestId("mp-room-code").innerText()).trim().match(/[A-Z0-9]{6}$/)?.[0];
    expect(room).toBeDefined();
    await guest.goto(`/#/race/battle/${room}`);
    await guest.getByTestId("mp-join-btn").click();
    await host.getByTestId("mp-start-match-btn").click();
    const text = host.getByTestId("mp-scramble-text");
    await expect(text).toHaveText(/^(?:[URFDLB][2']?(?:\s+|$)){2,}$/);
    const scramble = (await text.textContent())!.trim();
    await expect(guest.getByTestId("mp-scramble-text")).toHaveText(scramble);
    await guest.getByRole("button", { name: "Preview", exact: true }).click();
    for (const page of [host, guest]) {
      const net = page.getByTestId("battle-compact-preview").getByRole("img", { name: /white U, yellow D, green F, red R/ });
      await expect(net).toBeVisible();
      await expect.poll(() => read2D(net)).toEqual(expectedFaces(scramble));
    }
  } finally {
    await Promise.all([desktop.close(), phone.close()]);
    await server?.close();
  }
});

test("Solve 2×2 uses only R, U and F for every new scramble", async ({ page }) => {
  await page.goto("/#/solve");
  await page.getByRole("button", { name: /^Select puzzle/ }).click();
  await page.getByRole("option", { name: "2×2×2", exact: true }).click();
  const notation = page.getByTestId("v3-scramble-text");
  const allowed = /^(?:[RUF][2']?(?:\s+|$)){2,}$/;
  await expect(notation).toHaveText(allowed, { timeout: 20_000 });
  for (let i = 0; i < 5; i++) {
    const previous = await notation.innerText();
    await page.getByRole("button", { name: "New scramble" }).click();
    await expect(notation).not.toHaveText(previous);
    await expect(notation).toHaveText(allowed);
  }
});
