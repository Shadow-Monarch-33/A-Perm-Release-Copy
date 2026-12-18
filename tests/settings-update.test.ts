import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Settings } from "../src/components/Settings";
import { defaultPreferences } from "../src/data/preferences";

const state = vi.hoisted(() => ({
  pwa: { needRefresh: false, applying: false, offlineReady: true },
  guarded: false,
  apply: vi.fn(),
}));

vi.mock("../src/pwa/register", () => ({
  getPwaSnapshot: () => state.pwa,
  subscribePwa: vi.fn(),
  applyPwaUpdate: state.apply,
}));
vi.mock("../src/app/ActivityProvider", () => ({
  useActivity: () => ({ hasGuardedActivity: state.guarded }),
}));

function settings(open = true) {
  return renderToStaticMarkup(createElement(Settings, {
    open, preferences: defaultPreferences, close: vi.fn(), update: vi.fn(),
  }));
}

it("only offers a manual pending update in open Settings and respects activity and apply guards", () => {
  expect(settings()).not.toContain("Update now");
  state.pwa.needRefresh = true;
  expect(settings(false)).not.toContain("Update now");
  const pending = settings();
  expect(pending).toContain("Update now");
  expect(pending.indexOf("Update now")).toBeLessThan(pending.indexOf('id="timer-settings"'));
  expect(pending).not.toMatch(/<button[^>]*disabled[^>]*>Update now/);

  state.guarded = true;
  expect(settings()).toMatch(/<button[^>]*disabled[^>]*>Update now/);
  state.guarded = false;
  state.pwa.applying = true;
  expect(settings()).toMatch(/<button[^>]*disabled[^>]*>Updating…/);
  expect(state.apply).not.toHaveBeenCalled();
});
