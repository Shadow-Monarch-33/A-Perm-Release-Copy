import { lazy, Suspense, useEffect } from "react";
import { createHashRouter, parsePath, useLocation, useNavigate } from "react-router";
import { useOptionalAccount } from "../accounts/AccountProvider";
import Aperm3App from "../v3/Aperm3App";
import { resolveLegacyEntry, setPendingShareHash } from "./legacyLinks";

const LegacyV2App = lazy(() => import("../App"));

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

    navigate("/solve", { replace: true });
  }, [location.pathname, location.search, navigate]);

  return null;
}

function BetaLessonClosed() {
  return (
    <main className="beta-lesson-closed">
      <h1>Lmao nice try</h1>
    </main>
  );
}

function V2ComparisonRoute() {
  const account = useOptionalAccount();
  const navigate = useNavigate();

  if (account && !account.bootReady) {
    return <p role="status">Completing account transition…</p>;
  }

  if (account?.scope.kind === "account") {
    return (
      <main
        className="v3-stage-container"
        style={{ padding: "2rem 1.25rem", maxWidth: "36rem", margin: "0 auto" }}
        data-testid="v2-blocked-signed-in"
      >
        <h1>A Perm 2 is guest-only</h1>
        <p>
          You are currently signed in to your A Perm 3 account. Direct{" "}
          <code>/v2</code> routes are blocked while signed in so local guest
          storage cannot mix with or expose account data.
        </p>
        <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate("/solve", { replace: true })}
          >
            Return to A Perm 3
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate("/me", { replace: true })}
          >
            Manage account
          </button>
        </div>
      </main>
    );
  }

  return (
    <Suspense fallback={<p role="status">Loading A Perm 2 comparison…</p>}>
      <LegacyV2App routePrefix="/v2" />
    </Suspense>
  );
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
    ...(import.meta.env.PROD
      ? ["/learn/*", "/algorithms/*", "/v2/learn/*", "/v2/algorithms/*"].map((path) => ({
          path,
          element: <BetaLessonClosed />,
        }))
      : []),
    {
      path: "/v2",
      element: <V2ComparisonRoute />,
    },
    {
      path: "/v2/*",
      element: <V2ComparisonRoute />,
    },
    {
      path: "/",
      element: <Aperm3App />,
      children: [
        { index: true, element: null },
        { path: "solve", element: null },
        { path: "solve/keyboard", element: null },
        { path: "learn", element: null },
        ...(import.meta.env.DEV ? [{ path: "learn/*", element: null }] : []),
        { path: "train", element: null },
        { path: "train/:mode", element: null },
        { path: "race", element: null },
        { path: "race/battle", element: null },
        { path: "race/battle/:roomCode", element: null },
        { path: "race/ghost", element: null },
        { path: "race/challenges", element: null },
        { path: "race/community", element: null },
        { path: "me", element: null },
        { path: "me/*", element: null },
        { path: "u/:profileKey", element: null },
        { path: "profile", element: null },
        { path: "profile/social", element: null },
        { path: "profile/:subview", element: null },
        // Legacy A Perm 2 URL aliases mapped cleanly into A Perm 3
        { path: "timer", element: null },
        { path: "progress", element: null },
        { path: "progress/:subview", element: null },
        ...(import.meta.env.DEV ? [{ path: "algorithms/*", element: null }] : []),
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
  const router = createHashRouter(routes);
  const navigate = router.navigate.bind(router);
  // Give buttons, router links, and programmatic navigation the same motion.
  // The viewport-level native snapshot can cover the fixed mobile dock as the
  // workspace changes height. On phones V3Shell animates only the live main
  // element instead, leaving navigation outside the animation and interactive.
  // On desktop let the router own the native snapshot timing.
  router.navigate = (to: Parameters<typeof router.navigate>[0] | number, options?: Parameters<typeof router.navigate>[1]) => {
    if (typeof to === "number") return navigate(to);
    const target = typeof to === "string" ? parsePath(to) : to ?? {};
    const current = router.state.location;
    const isNewPath = target.pathname && target.pathname !== "." && target.pathname !== current.pathname;
    const isSocialTab = (!target.pathname || target.pathname === current.pathname) &&
      current.pathname === "/profile/social" &&
      new URLSearchParams(target.search).get("tab") !== new URLSearchParams(current.search).get("tab");
    if (
      options?.viewTransition !== undefined || options?.replace || (options && "formMethod" in options) ||
      (!isNewPath && !isSocialTab) ||
      typeof document.startViewTransition !== "function" ||
      window.matchMedia("(max-width: 767px)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return navigate(to, options);
    return navigate(to, { ...options, viewTransition: true });
  };
  return router;
}
