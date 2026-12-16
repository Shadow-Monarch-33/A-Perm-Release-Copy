import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "./styles.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/timer.css";
import "./styles/algorithms.css";
import "./styles/practice.css";
import "./styles/progress.css";
import "./styles/compete.css";
import "./v3/styles/v3.css";
import "./v3/styles/dropdowns.css";
import { InputProvider } from "./input/InputProvider";
import { installPointerButtonFocus } from "./input/pointerButtonFocus";
import { ActivityProvider } from "./app/ActivityProvider";
import { AccountProvider } from "./accounts/AccountProvider";
import { normalizeLegacyUrlBeforeRouter } from "./app/legacyLinks";
import { createAppRouter } from "./app/router";
import { initPwaRegistration } from "./pwa/register";

// Direct requests and hash bookmarks share the same closed beta lesson routes.
if (import.meta.env.PROD && !window.location.hash && /^\/(?:v2\/)?(?:learn|algorithms)(?:\/|$)/i.test(window.location.pathname)) {
  const url = new URL(window.location.href);
  url.hash = url.pathname + url.search;
  url.pathname = "/";
  url.search = "";
  window.history.replaceState(window.history.state, "", url);
}
normalizeLegacyUrlBeforeRouter();
initPwaRegistration();
const router = createAppRouter();

const root = document.getElementById("root")!;
createRoot(root).render(
  <InputProvider>
    <ActivityProvider>
      <AccountProvider>
        <RouterProvider router={router} />
      </AccountProvider>
    </ActivityProvider>
  </InputProvider>,
);

const uninstallPointerButtonFocus = installPointerButtonFocus();
import.meta.hot?.dispose(uninstallPointerButtonFocus);
