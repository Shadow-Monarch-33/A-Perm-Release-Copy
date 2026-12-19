import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Settings } from "../src/components/Settings";
import { defaultPreferences } from "../src/data/preferences";

vi.mock("../src/app/ActivityProvider", () => ({
  useActivity: () => ({ hasGuardedActivity: false }),
}));

it("does not ask users to install a release in Settings", () => {
  const html = renderToStaticMarkup(createElement(Settings, {
    open: true, preferences: defaultPreferences, close: vi.fn(), update: vi.fn(),
  }));
  expect(html).toContain('id="timer-settings"');
  expect(html).not.toMatch(/Update available|Update now/);
});
