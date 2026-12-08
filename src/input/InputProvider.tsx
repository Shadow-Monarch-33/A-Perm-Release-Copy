import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  describeEventTarget,
  routeBlurOrHidden,
  routeKeyDown,
  routeKeyUp,
  type HeldKeyOwner,
  type OverlayRegistration,
  type TimerSurfaceRegistration,
} from "./policy";

export interface InputCoordinator {
  registerSurface: (surface: TimerSurfaceRegistration) => () => void;
  updateSurface: (surface: TimerSurfaceRegistration) => void;
  registerOverlay: (overlay: OverlayRegistration) => () => void;
  focusActiveTimer: (preferredSurfaceId?: string) => boolean;
  hasOpenOverlay: () => boolean;
}

const InputCoordinatorContext = createContext<InputCoordinator | null>(null);

function hasOpenModalInDom(): boolean {
  if (typeof document === "undefined") return false;
  return Array.from(
    document.querySelectorAll('dialog[open], [role="dialog"]'),
  ).some((el) => !el.closest("[hidden]"));
}

export function InputProvider({ children }: { children: ReactNode }) {
  const surfacesRef = useRef<Map<string, TimerSurfaceRegistration>>(new Map());
  const overlaysRef = useRef<OverlayRegistration[]>([]);
  const heldKeyOwnerRef = useRef<HeldKeyOwner | null>(null);

  const registerSurface = useCallback(
    (surface: TimerSurfaceRegistration) => {
      surfacesRef.current.set(surface.id, surface);
      return () => {
        surfacesRef.current.delete(surface.id);
        if (heldKeyOwnerRef.current?.surfaceId === surface.id) {
          heldKeyOwnerRef.current = null;
        }
      };
    },
    [],
  );

  const updateSurface = useCallback((surface: TimerSurfaceRegistration) => {
    surfacesRef.current.set(surface.id, surface);
  }, []);

  const registerOverlay = useCallback((overlay: OverlayRegistration) => {
    overlaysRef.current = [
      ...overlaysRef.current.filter((o) => o.id !== overlay.id),
      overlay,
    ];
    return () => {
      overlaysRef.current = overlaysRef.current.filter(
        (o) => o.id !== overlay.id,
      );
    };
  }, []);

  const focusActiveTimer = useCallback((preferredSurfaceId?: string): boolean => {
    if (overlaysRef.current.length > 0 || hasOpenModalInDom()) return false;
    const surfaces = [...surfacesRef.current.values()];
    const target =
      (preferredSurfaceId
        ? surfaces.find((s) => s.id === preferredSurfaceId && s.visible)
        : undefined) ?? surfaces.find((s) => s.visible);
    const root = target?.root;
    if (!root) return false;
    if (document.activeElement === root) return true;

    // Quiet app-driven focus, not native focus reached with Tab/Shift+Tab.
    root.setAttribute("data-timer-auto-focus", "");
    root.focus({ preventScroll: true });
    if (document.activeElement !== root) {
      root.removeAttribute("data-timer-auto-focus");
      return false;
    }
    root.addEventListener("blur", () => {
      root.removeAttribute("data-timer-auto-focus");
    }, { once: true });
    return true;
  }, []);

  const hasOpenOverlay = useCallback(
    (): boolean => overlaysRef.current.length > 0 || hasOpenModalInDom(),
    [],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const surfaces = [...surfacesRef.current.values()];
      const overlays = overlaysRef.current;
      const { outcome, nextHeldKeyOwner } = routeKeyDown(
        {
          code: e.code,
          key: e.key,
          repeat: e.repeat,
          isComposing: e.isComposing,
          keyCode: e.keyCode,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
          timeStamp: e.timeStamp,
        },
        surfaces,
        overlays,
        hasOpenModalInDom(),
        heldKeyOwnerRef.current,
        (surfaceRoot) => describeEventTarget(e.target, surfaceRoot),
        document.hidden,
      );
      heldKeyOwnerRef.current = nextHeldKeyOwner;
      if (!outcome.consumed) return;

      e.preventDefault();
      if (outcome.type === "close-top-overlay") {
        overlays.find((o) => o.id === outcome.overlayId)?.close();
        return;
      }
      const surface = surfacesRef.current.get(outcome.surfaceId);
      if (!surface) return;
      if (outcome.type === "press-start-or-stop") {
        if (outcome.claimKey || surface.phase === "running") {
          surface.onPress("keyboard", e.timeStamp);
        }
      } else if (outcome.type === "cancel-attempt") {
        surface.onCancelAttempt();
      } else if (outcome.type === "escape-surface") {
        surface.onEscape?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const { outcome, nextHeldKeyOwner } = routeKeyUp(
        e.code,
        heldKeyOwnerRef.current,
      );
      heldKeyOwnerRef.current = nextHeldKeyOwner;
      if (!outcome.consumed) return;
      e.preventDefault();
      if (outcome.type === "release-key") {
        surfacesRef.current.get(outcome.surfaceId)?.onRelease("keyboard");
      }
    };

    const releasePreStartHold = () => {
      const surfaces = [...surfacesRef.current.values()];
      const { outcome, nextHeldKeyOwner } = routeBlurOrHidden(
        surfaces,
        heldKeyOwnerRef.current,
      );
      heldKeyOwnerRef.current = nextHeldKeyOwner;
      if (outcome.type === "cancel-prestart") {
        surfacesRef.current.get(outcome.surfaceId)?.onCancelPreStart();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        releasePreStartHold();
      } else {
        for (const s of surfacesRef.current.values()) {
          if (s.visible) s.onWakeTick();
        }
      }
    };

    const onWindowBlur = () => {
      releasePreStartHold();
    };

    const onWindowFocus = () => {
      for (const s of surfacesRef.current.values()) {
        if (s.visible) s.onWakeTick();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("focus", onWindowFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const value = useMemo<InputCoordinator>(
    () => ({
      registerSurface,
      updateSurface,
      registerOverlay,
      focusActiveTimer,
      hasOpenOverlay,
    }),
    [
      registerSurface,
      updateSurface,
      registerOverlay,
      focusActiveTimer,
      hasOpenOverlay,
    ],
  );

  return (
    <InputCoordinatorContext.Provider value={value}>
      {children}
    </InputCoordinatorContext.Provider>
  );
}

export function useInputCoordinator(): InputCoordinator {
  const ctx = useContext(InputCoordinatorContext);
  if (!ctx) {
    throw new Error("useInputCoordinator must be used within InputProvider");
  }
  return ctx;
}

export function useOptionalInputCoordinator(): InputCoordinator | null {
  return useContext(InputCoordinatorContext);
}
