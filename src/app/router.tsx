import { lazy, Suspense, useEffect } from "react";
import { createHashRouter, useLocation, useNavigate } from "react-router";
import App from "../App";
import { resolveLegacyEntry, setPendingShareHash } from "./legacyLinks";

const PrimitivesDemo = import.meta.env.DEV
  ? lazy(() => import("../components/ui/PrimitivesDemo"))
  : null;

function LegacyOrFallbackRedirect() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const rawHash =
      typeof window !== "undefined" && window.location.hash
        ? window.location.hash
        : `#${location.pathname}`;
    const rawSearch =
      typeof window !== "undefined" ? window.location.search : location.search;

    const resolved = resolveLegacyEntry(rawSearch, rawHash);
    if (resolved) {
      if (resolved.shareHash) {
        setPendingShareHash(resolved.shareHash);
      }
      navigate(resolved.route, { replace: true });
      return;
    }

    navigate("/timer", { replace: true });
  }, [location.pathname, location.search, navigate]);

  return null;
}

export function createAppRouter() {
  const routes = [
    ...(import.meta.env.DEV && PrimitivesDemo
      ? [
          {
            path: "/dev/primitives",
            element: (
              <Suspense fallback={<p role="status">Loading primitives…</p>}>
                <PrimitivesDemo />
              </Suspense>
            ),
          },
        ]
      : []),
    {
      path: "/",
      element: <App />,
      children: [
        { index: true, element: null },
        { path: "timer", element: null },
        { path: "progress", element: null },
        { path: "progress/:subview", element: null },
        { path: "algorithms", element: null },
        { path: "algorithms/:method", element: null },
        { path: "algorithms/:method/:stage", element: null },
        { path: "algorithms/:method/:stage/:collection", element: null },
        { path: "algorithms/:method/:stage/:collection/:caseId", element: null },
        { path: "practice", element: null },
        { path: "practice/:mode", element: null },
        { path: "compete", element: null },
        { path: "compete/battle", element: null },
        { path: "compete/battle/:roomCode", element: null },
        { path: "compete/ghost", element: null },
        { path: "compete/challenges", element: null },
        { path: "compete/community", element: null },
        { path: "legal", element: null },
        { path: "legal/:section", element: null },
        { path: "*", element: <LegacyOrFallbackRedirect /> },
      ],
    },
  ];
  return createHashRouter(routes);
}
