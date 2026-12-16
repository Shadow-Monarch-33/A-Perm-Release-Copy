// Keep pointer clicks from leaving an ordinary button armed for the next Space
// press. Composite widgets and intentional focus targets own their own focus.
const BUTTON = 'button, input:is([type="button"], [type="submit"], [type="reset"], [type="image"])';
const OWNS_FOCUS = [
  '[data-keep-pointer-focus]',
  '[aria-haspopup]:not([aria-haspopup="false"])',
  '[aria-expanded]',
  '[role="combobox"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="radio"]',
  '[role="option"]',
].join(",");

export function installPointerButtonFocus(): () => void {
  const onClick = (event: MouseEvent) => {
    // Keyboard, assistive-technology and programmatic click activation do not
    // have a pointer click count. Never interfere with their focus.
    if (!event.isTrusted || event.detail === 0 || event.button !== 0) return;
    if (event instanceof PointerEvent && !event.pointerType) return;
    // A click handler may already have swapped the SVG icon beneath the pointer.
    // The original event path still identifies its native button.
    const button = event.composedPath().find(
      (node): node is HTMLElement => node instanceof HTMLElement && node.matches(BUTTON),
    );
    if (!button || button.matches(OWNS_FOCUS)) return;
    if (document.activeElement !== button) return;

    queueMicrotask(() => {
      // A button may open a dialog, focus a field, or navigate. Respect whatever
      // the component already focused, and don't touch alternate focus targets.
      if (document.activeElement !== button) return;
      const modal = button.closest<HTMLElement>('dialog[open], [role="dialog"][aria-modal="true"]');
      if (modal?.hasAttribute("tabindex")) modal.focus({ preventScroll: true });
      if (document.activeElement === button) button.blur();
    });
  };
  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}
