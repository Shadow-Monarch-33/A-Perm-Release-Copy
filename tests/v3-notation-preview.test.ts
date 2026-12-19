import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { LearnView } from "../src/v3/learn/LearnView";
import { NOTATION_PATH } from "../src/v3/learn/notation";

it("opens interactive notation from the local Learn index without linking to blocked lessons", () => {
  vi.stubGlobal("window", {
    location: { hostname: "localhost", search: "" },
    matchMedia: () => ({ matches: true }),
  });
  try {
    const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [NOTATION_PATH] },
      createElement(LearnView, { visible: true, onTrainExecution: vi.fn(), onTrainRecognition: vi.fn() })));
    expect(html).toContain('aria-label="Back to Learn"');
    expect(html).toContain('data-testid="v3-notation-move-R"');
    expect(html).not.toContain("/learn/algorithm-basics");
  } finally {
    vi.unstubAllGlobals();
  }
});
