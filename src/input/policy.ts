import { isActive, type TimerPhase } from "../core/timer";

export type TimerMode = "solo" | "execution" | "battle" | "ghost" | "challenge";

export interface TimerSurfaceRegistration {
  id: string;
  mode: TimerMode;
  root: HTMLElement | null;
  visible: boolean;
  ready: boolean;
  phase: TimerPhase;
  allowCancel: boolean;
  onPress: (source: string, eventTime?: number) => void;
  onRelease: (source: string) => void;
  onCancelPreStart: () => void;
  onCancelAttempt: () => void;
  onEscape?: () => void;
  onWakeTick: () => void;
}

export interface OverlayRegistration {
  id: string;
  close: () => void;
}

export interface TargetDescriptor {
  insideEditable: boolean;
  insideNativeControl: boolean;
  insideDialog: boolean;
  insideSurfaceRoot: boolean;
  isSurfaceRoot: boolean;
}

export interface KeyEventDescriptor {
  code: string;
  key: string;
  repeat: boolean;
  isComposing: boolean;
  keyCode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  timeStamp: number;
}

export interface HeldKeyOwner {
  surfaceId: string;
  code: "Space" | "Enter";
}

export type InputRoutingOutcome =
  | { type: "none"; consumed: false }
  | { type: "close-top-overlay"; consumed: true; overlayId: string }
  | { type: "press-start-or-stop"; consumed: true; surfaceId: string; claimKey: "Space" | "Enter" | null }
  | { type: "release-key"; consumed: true; surfaceId: string }
  | { type: "cancel-attempt"; consumed: true; surfaceId: string }
  | { type: "escape-surface"; consumed: true; surfaceId: string }
  | { type: "cancel-prestart"; consumed: true; surfaceId: string };

const NON_STOP_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Fn",
  "FnLock",
  "Hyper",
  "Super",
  "Symbol",
  "SymbolLock",
  "ContextMenu",
  "WakeUp",
]);

export function isStoppableKeyEvent(
  e: Pick<
    KeyEventDescriptor,
    "repeat" | "isComposing" | "keyCode" | "ctrlKey" | "metaKey" | "altKey" | "key"
  >,
): boolean {
  if (e.repeat || e.isComposing || e.keyCode === 229) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (NON_STOP_KEYS.has(e.key)) return false;
  return true;
}

export function isActivePhase(phase: TimerPhase): boolean {
  return isActive({
    phase,
    elapsed: 0,
    heldAt: 0,
    startedAt: 0,
    stoppedAt: -Infinity,
    inspectionStartedAt: null,
    inspectionElapsed: 0,
    inspectionPenalty: "none",
  });
}

const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';
const NATIVE_CONTROL_SELECTOR =
  'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [role="option"], [role="menuitem"], [role="checkbox"], [role="radio"]';

export function describeEventTarget(
  target: EventTarget | null,
  surfaceRoot: HTMLElement | null,
): TargetDescriptor {
  if (!(target instanceof Element)) {
    return {
      insideEditable: false,
      insideNativeControl: false,
      insideDialog: false,
      insideSurfaceRoot: false,
      isSurfaceRoot: false,
    };
  }
  const isSurfaceRoot = surfaceRoot !== null && target === surfaceRoot;
  const insideSurfaceRoot =
    surfaceRoot !== null && (isSurfaceRoot || surfaceRoot.contains(target));
  const insideEditable = Boolean(target.closest(EDITABLE_SELECTOR));
  const control = target.closest(NATIVE_CONTROL_SELECTOR);
  const insideNativeControl = Boolean(
    control && (surfaceRoot === null || control !== surfaceRoot),
  );
  const insideDialog = Boolean(
    target.closest('dialog, [role="dialog"]'),
  );
  return {
    insideEditable,
    insideNativeControl,
    insideDialog,
    insideSurfaceRoot,
    isSurfaceRoot,
  };
}

export function isProtectedControlTarget(desc: TargetDescriptor): boolean {
  if (desc.insideDialog) return true;
  if (desc.insideEditable) return true;
  if (desc.insideNativeControl) return true;
  return false;
}

export function resolveEligibleSurface(
  surfaces: readonly TimerSurfaceRegistration[],
  overlays: readonly OverlayRegistration[],
  hasOpenDomModal = false,
): TimerSurfaceRegistration | null {
  if (overlays.length > 0 || hasOpenDomModal) return null;

  const visibleSurfaces = surfaces.filter((s) => s.visible);
  const activeSurface = visibleSurfaces.find((s) => isActivePhase(s.phase));
  if (activeSurface) return activeSurface;

  const readySurfaces = visibleSurfaces.filter((s) => s.ready);
  if (readySurfaces.length === 0) return null;
  if (readySurfaces.length > 1 && import.meta.env?.DEV) {
    console.warn(
      "[InputProvider] Multiple visible ready timer surfaces registered:",
      readySurfaces.map((s) => s.id),
    );
  }
  return readySurfaces[0];
}

export function routeKeyDown(
  e: KeyEventDescriptor,
  surfaces: readonly TimerSurfaceRegistration[],
  overlays: readonly OverlayRegistration[],
  hasOpenDomModal: boolean,
  heldKeyOwner: HeldKeyOwner | null,
  describeTarget: (surfaceRoot: HTMLElement | null) => TargetDescriptor,
  documentHidden = false,
): { outcome: InputRoutingOutcome; nextHeldKeyOwner: HeldKeyOwner | null } {
  if (documentHidden) {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  // Tab / Shift+Tab always navigate focus and never start or stop timing.
  if (e.key === "Tab") {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  // Escape prioritizes the topmost registered overlay.
  if (e.code === "Escape") {
    if (overlays.length > 0) {
      const top = overlays[overlays.length - 1];
      return {
        outcome: { type: "close-top-overlay", consumed: true, overlayId: top.id },
        nextHeldKeyOwner: null,
      };
    }
    if (hasOpenDomModal) {
      return {
        outcome: { type: "none", consumed: false },
        nextHeldKeyOwner: heldKeyOwner,
      };
    }
    const active = surfaces.find((s) => s.visible && isActivePhase(s.phase));
    if (active) {
      return {
        outcome: active.allowCancel
          ? { type: "cancel-attempt", consumed: true, surfaceId: active.id }
          : { type: "escape-surface", consumed: true, surfaceId: active.id },
        nextHeldKeyOwner: null,
      };
    }
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  const eligible = resolveEligibleSurface(surfaces, overlays, hasOpenDomModal);
  if (!eligible) {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  const target = describeTarget(eligible.root);

  // A second activation key cannot replace the key that started this hold.
  // Otherwise releasing Enter while Space is still held can start the timer.
  const activationKey = e.code === "Space" || e.code === "Enter";
  if (activationKey && !isStoppableKeyEvent({ ...e, repeat: false })) {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  // Running timer: permitted any-key-to-stop excluding modifiers, composition, Tab/Escape, and protected controls.
  if (eligible.phase === "running") {
    if (isStoppableKeyEvent(e) && !isProtectedControlTarget(target)) {
      return {
        outcome: {
          type: "press-start-or-stop",
          consumed: true,
          surfaceId: eligible.id,
          claimKey: null,
        },
        nextHeldKeyOwner: null,
      };
    }
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  if (isProtectedControlTarget(target)) {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: heldKeyOwner,
    };
  }

  if (e.code === "Space") {
    if (!eligible.ready && !isActivePhase(eligible.phase)) {
      return {
        outcome: { type: "none", consumed: false },
        nextHeldKeyOwner: heldKeyOwner,
      };
    }
    if (e.repeat || heldKeyOwner) {
      return {
        outcome: {
          type: "press-start-or-stop",
          consumed: true,
          surfaceId: eligible.id,
          claimKey: null,
        },
        nextHeldKeyOwner: heldKeyOwner,
      };
    }
    return {
      outcome: {
        type: "press-start-or-stop",
        consumed: true,
        surfaceId: eligible.id,
        claimKey: "Space",
      },
      nextHeldKeyOwner: { surfaceId: eligible.id, code: "Space" },
    };
  }

  // Enter activates ONLY when the timer surface itself is focused (matching role="button").
  if (e.code === "Enter" && target.isSurfaceRoot) {
    if (!eligible.ready && !isActivePhase(eligible.phase)) {
      return {
        outcome: { type: "none", consumed: false },
        nextHeldKeyOwner: heldKeyOwner,
      };
    }
    if (e.repeat || heldKeyOwner) {
      return {
        outcome: {
          type: "press-start-or-stop",
          consumed: true,
          surfaceId: eligible.id,
          claimKey: null,
        },
        nextHeldKeyOwner: heldKeyOwner,
      };
    }
    return {
      outcome: {
        type: "press-start-or-stop",
        consumed: true,
        surfaceId: eligible.id,
        claimKey: "Enter",
      },
      nextHeldKeyOwner: { surfaceId: eligible.id, code: "Enter" },
    };
  }

  return {
    outcome: { type: "none", consumed: false },
    nextHeldKeyOwner: heldKeyOwner,
  };
}

export function routeKeyUp(
  code: string,
  heldKeyOwner: HeldKeyOwner | null,
): { outcome: InputRoutingOutcome; nextHeldKeyOwner: HeldKeyOwner | null } {
  if (!heldKeyOwner) {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: null,
    };
  }
  if (code === heldKeyOwner.code) {
    return {
      outcome: {
        type: "release-key",
        consumed: true,
        surfaceId: heldKeyOwner.surfaceId,
      },
      nextHeldKeyOwner: null,
    };
  }
  return {
    outcome: { type: "none", consumed: false },
    nextHeldKeyOwner: heldKeyOwner,
  };
}

export function routeBlurOrHidden(
  surfaces: readonly TimerSurfaceRegistration[],
  heldKeyOwner: HeldKeyOwner | null,
): { outcome: InputRoutingOutcome; nextHeldKeyOwner: HeldKeyOwner | null } {
  if (!heldKeyOwner) {
    return {
      outcome: { type: "none", consumed: false },
      nextHeldKeyOwner: null,
    };
  }
  const ownerSurface = surfaces.find((s) => s.id === heldKeyOwner.surfaceId);
  if (
    ownerSurface &&
    (ownerSurface.phase === "arming" ||
      ownerSurface.phase === "ready" ||
      ownerSurface.phase === "inspection-start")
  ) {
    return {
      outcome: {
        type: "cancel-prestart",
        consumed: true,
        surfaceId: ownerSurface.id,
      },
      nextHeldKeyOwner: null,
    };
  }
  return {
    outcome: { type: "none", consumed: false },
    nextHeldKeyOwner: null,
  };
}
