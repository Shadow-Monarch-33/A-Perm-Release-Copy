import type { InputCoordinator } from "./InputProvider";

export function isPointerActivation(e: { detail: number }): boolean {
  return e.detail > 0;
}

function isElementDisabled(el: HTMLElement): boolean {
  return (
    "disabled" in el && Boolean((el as HTMLButtonElement).disabled)
  ) || el.getAttribute("aria-disabled") === "true";
}

export function captureFocusOrigin(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const active = document.activeElement;
  return active instanceof HTMLElement ? active : null;
}

export function focusElement(el: HTMLElement | null | undefined): boolean {
  if (!el || !el.isConnected || isElementDisabled(el)) return false;
  el.focus({ preventScroll: true });
  return document.activeElement === el;
}

export function resolveFocusableElement(
  target: HTMLElement | string | (() => HTMLElement | null) | null | undefined,
): HTMLElement | null {
  if (!target) return null;
  if (typeof target === "function") return target();
  if (typeof target === "string") {
    return typeof document !== "undefined"
      ? document.querySelector<HTMLElement>(target)
      : null;
  }
  return target;
}

export function restoreFocusOrigin(
  origin: HTMLElement | null,
  fallback?: HTMLElement | string | (() => HTMLElement | null) | null,
): boolean {
  if (focusElement(origin)) return true;
  const resolvedFallback = resolveFocusableElement(fallback);
  if (focusElement(resolvedFallback)) return true;
  if (typeof document !== "undefined") {
    const heading = document.querySelector<HTMLElement>(
      "[data-route-heading], main h1, h1, #timer",
    );
    if (heading) {
      if (!heading.hasAttribute("tabindex") && heading.tagName !== "DIV") {
        heading.setAttribute("tabindex", "-1");
      }
      if (focusElement(heading)) return true;
    }
  }
  return false;
}

export const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (el) =>
      !el.closest("[hidden]") &&
      getComputedStyle(el).visibility !== "hidden" &&
      (el.getClientRects().length > 0 || el === document.activeElement),
  );
}

export function trapTabKeyInContainer(
  e: { key: string; shiftKey: boolean; preventDefault: () => void },
  container: HTMLElement | null,
): void {
  if (e.key !== "Tab" || !container) return;
  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    e.preventDefault();
    container.focus({ preventScroll: true });
    return;
  }
  const active = document.activeElement;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const index = active instanceof HTMLElement ? focusables.indexOf(active) : -1;
  if (index === -1) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus({ preventScroll: true });
    return;
  }
  if (e.shiftKey && index === 0) {
    e.preventDefault();
    last.focus({ preventScroll: true });
  } else if (!e.shiftKey && index === focusables.length - 1) {
    e.preventDefault();
    first.focus({ preventScroll: true });
  }
}

export function focusTimerSurface(
  coordinator: InputCoordinator | null,
  preferredSurfaceId?: string,
): boolean {
  return coordinator?.focusActiveTimer(preferredSurfaceId) ?? false;
}
