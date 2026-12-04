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
import { ActivityProvider } from "./app/ActivityProvider";
import { AccountProvider } from "./accounts/AccountProvider";
import { normalizeLegacyUrlBeforeRouter } from "./app/legacyLinks";
import { createAppRouter } from "./app/router";
import { initPwaRegistration } from "./pwa/register";

normalizeLegacyUrlBeforeRouter();
initPwaRegistration();
const router = createAppRouter();

createRoot(document.getElementById("root")!).render(
  <InputProvider>
    <ActivityProvider>
      <AccountProvider>
        <RouterProvider router={router} />
      </AccountProvider>
    </ActivityProvider>
  </InputProvider>,
);
