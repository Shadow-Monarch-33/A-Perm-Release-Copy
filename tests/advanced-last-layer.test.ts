import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { LearnView } from "../src/v3/learn/LearnView";
import { executionCases } from "../src/execution/exercises";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["oll-2", "U y' F R U R' U' F' f R U R' U' f' y"],
  ["oll-3", "y' f R U R' U' f' U' F R U R' U' F' y"],
  ["oll-4", "y' f R U R' U' f' U F R U R' U' F' y"],
  ["oll-44", "U2 F U R U' R' F'"],
  ["pll-aa", "U' x L2 D2 L' U' L D2 L' U L' x' U"],
  ["pll-v", "R' U R' U' y R' F' R2 U' R' U R' F R F y'"],
])("%s shows the same primary in Advanced CFOP and Train", async (id, moves) => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  const family = id.split("-")[0];
  const html = renderToStaticMarkup(createElement(MemoryRouter, {
    initialEntries: [`/learn/${family}/${id}`],
  }, createElement(LearnView, { visible: true, onTrainExecution: vi.fn(), onTrainRecognition: vi.fn() })));
  expect(html.replaceAll("&#x27;", "'")).toContain(`data-testid="v3-case-primary-alg">${moves}</code>`);
  expect(html).not.toMatch(/jperm\.net|speedcubedb\.com/i);
  const entry = (await executionCases(family)).find(item => item.id === id)!;
  expect(entry.variants[0]).toMatchObject({ notation: moves, id: id + "-primary" });
});
