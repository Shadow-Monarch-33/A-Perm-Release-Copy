import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Navigate } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { createAppRouter } from "../src/app/router";
import { LearnView } from "../src/v3/learn/LearnView";

vi.mock("react-router", async (importOriginal) => {
  const router = await importOriginal<typeof import("react-router")>();
  return { ...router, createHashRouter: router.createMemoryRouter };
});
vi.mock("../src/v3/Aperm3App", () => ({ default: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each(["", "?cfop=1", "?cfop=0&workshops=1"])("keeps one Learn index with search %s", (search) => {
  vi.stubGlobal("window", { location: { hostname: "localhost", search }, matchMedia: () => ({ matches: true }) });
  for (const path of ["/learn", "/learn/method/roux", "/learn/algorithm-basics", "/learn/2look-pll"]) {
    const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] },
      createElement(LearnView, { visible: true, onTrainExecution: vi.fn(), onTrainRecognition: vi.fn() })));
    expect(html.match(/href="[^"]+"/g)).toEqual([
      'href="/learn/notation"', 'href="/learn/layer-by-layer"', 'href="/learn/cfop"',
    ]);
  }
});

it.each([true, false])("matches Learn, old aliases and Train with DEV=%s", async (dev) => {
  vi.stubEnv("DEV", dev);
  vi.stubEnv("PROD", !dev);
  const router = createAppRouter();
  async function match(path: string) {
    await router.navigate(path, { viewTransition: false });
    return router.state.matches.at(-1)!.route;
  }
  try {
    expect((await match("/learn")).path).toBe("learn");
    expect((await match("/train/execution")).path).toBe("train/:mode");
    for (const path of ["/learn/notation", "/learn/layer-by-layer", "/learn/layer-by-layer/position-corners",
      "/learn/cfop/beginner/first-solve/corners", "/learn/cfop", "/learn/cfop/beginner/pll",
      "/learn/cfop/advanced/oll", "/learn/f2l", "/learn/oll/oll-27", "/learn/pll/pll-aa"]) {
      const route = await match(path);
      expect(route.path).toBe(dev ? "learn/*" : path.slice(1).replace(/\/(oll-27|pll-aa)$/, "/:caseId"));
      expect(route.element).toBeNull();
    }
    for (const path of ["/learn/method/roux", "/learn/algorithm-basics", "/learn/2look-oll",
      "/learn/cfop/advanced/zz", "/learn/layer-by-layer/unknown", "/algorithms/zz",
      "/v2/learn/notation", "/v2/algorithms/cfop"]) {
      const route = await match(path);
      if (!dev) expect(renderToStaticMarkup(route.element)).toContain("beta-lesson-closed");
      else if (path.startsWith("/learn/")) expect(route.path).toBe("learn/*");
      else expect(route.element).toMatchObject({ type: Navigate, props: { replace: true, to: "/learn" } });
    }
  } finally {
    router.dispose();
  }
});

it("keeps Advanced case lists and Train actions independent of old parent queries", () => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  function render(path: string) {
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] },
      createElement(LearnView, { visible: true, onTrainExecution: vi.fn(), onTrainRecognition: vi.fn() })));
  }
  for (const [id, count] of [["oll", 57], ["pll", 21]] as const) {
    const grid = render(`/learn/${id}?from=zz/ocll`);
    expect(grid).toContain("Advanced CFOP");
    expect(grid).toContain("Train this set");
    expect(grid.match(/data-testid="v3-case-tile-/g)).toHaveLength(count);
    expect(grid).not.toContain("v3-case-tile-alg");
  }
  expect(render("/learn/f2l")).toContain("Loading verified cases");
  const casePage = render("/learn/oll/oll-27?stage=eo&from=learn");
  expect(casePage).toContain("Train this case");
  expect(casePage).toContain("Quiz Recognition");
  expect(casePage).toContain('data-testid="v3-case-detail-oll-27"');
});
