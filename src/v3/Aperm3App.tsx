import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { NavigationGuard } from "../app/NavigationGuard";
import { UpdateNotice } from "../pwa/UpdateNotice";
import {
  isLegalPath,
  legalSectionFromPathname,
  pathForLegalSection,
  pathForV3Mode,
  v3ModeFromPathname,
  type LegalSection,
  type V3Mode,
} from "../app/routePaths";
import { useActivity } from "../app/ActivityProvider";
import { usePreferences } from "../hooks/usePreferences";
import { useTheme } from "../hooks/useTheme";
import { useSolves } from "../hooks/useSolves";
import { useSessions } from "../hooks/useSessions";
import { Settings } from "../components/Settings";
import { LivingCubeProvider } from "./cube/LivingCubeContext";
import { V3Shell } from "./shell/V3Shell";

const LegalPage = lazy(() =>
  import("../legal/LegalPage").catch(() => ({
    default: () => (
      <p role="alert">
        Legal and privacy details could not load. Reload to try again.
      </p>
    ),
  })),
);

export default function Aperm3App() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const activity = useActivity();

  const mode = v3ModeFromPathname(location.pathname);
  const onLegalRoute = isLegalPath(location.pathname);
  const legalSection = legalSectionFromPathname(location.pathname);

  const {
    preferences,
    update,
    reload: reloadPreferences,
  } = usePreferences();
  const theme = useTheme(preferences.theme);
  const history = useSolves();
  const currentEvent = preferences.currentEvent ?? "333";
  const sessions = useSessions(currentEvent, history.solves);

  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleNavigateMode = useCallback(
    (nextMode: V3Mode) => {
      if (activity.isLocked) return;
      routerNavigate(pathForV3Mode(nextMode));
    },
    [activity.isLocked, routerNavigate],
  );

  // Sync page focus on top-level mode switches
  useEffect(() => {
    if (activity.hasActiveTimer || settingsOpen) return;
    if (mode === "solve" && !onLegalRoute) return;
    const id = requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>(
        "[data-v3-screen-heading], [data-route-heading], h1",
      );
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [mode, onLegalRoute, activity.hasActiveTimer, settingsOpen]);

  return (
    <LivingCubeProvider>
      <V3Shell
        mode={mode}
        receded={activity.hasActiveTimer}
        isSecondaryRoute={onLegalRoute}
        locked={activity.isLocked}
        theme={theme}
        onNavigateMode={handleNavigateMode}
        onToggleTheme={() => update({ theme: theme === "light" ? "dark" : "light" })}
        onOpenSettings={() => setSettingsOpen(true)}
      >
        <NavigationGuard />
        <UpdateNotice />
        <Outlet />

        {onLegalRoute && (
          <div className="v3-stage-container">
            <Suspense fallback={<p role="status">Loading legal details…</p>}>
              <LegalPage
                section={legalSection}
                onNavigateSection={(next: LegalSection) =>
                  routerNavigate(pathForLegalSection(next))
                }
                onBackToTimer={() => routerNavigate("/solve")}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </Suspense>
          </div>
        )}

        {!onLegalRoute && (
          <div className="v3-stage-container" data-testid={`v3-screen-${mode}`}>
            <h1 data-v3-screen-heading>{mode.toUpperCase()}</h1>
            <p>{preferences.currentEvent ?? "333"} · Loading workspace</p>
          </div>
        )}

        <Settings
          open={settingsOpen}
          close={() => setSettingsOpen(false)}
          preferences={preferences}
          update={update}
          onOpenLegal={(section) => {
            setSettingsOpen(false);
            routerNavigate(pathForLegalSection(section));
          }}
          onDataImported={async () => {
            reloadPreferences();
            await history.reload();
            sessions.reload();
            window.dispatchEvent(new CustomEvent("aperm:data-imported"));
          }}
        />
      </V3Shell>
    </LivingCubeProvider>
  );
}
