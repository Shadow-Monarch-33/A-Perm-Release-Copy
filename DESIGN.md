# DESIGN.md — A Perm 2.0 Visual & Interaction System

## Aesthetic Direction: Technical Calibration Instrument

A Perm 2.0 prioritizes instant readability, zero-latency timing clarity, and uncluttered workspace ergonomics over decorative cards or neon gaming motifs.

- **Palette & Contrast:** Crisp mineral canvas (`#f2f5f4` light / `#131818` dark) paired with pure clean surfaces (`#ffffff` / `#1b2222`), deep slate-charcoal typography (`#15211f` / `#eff4f2`), and calibrated precision teal accents (`#0f6b60` / `#2dd4bf`). All body text and muted/placeholder labels maintain $\ge 4.5:1$ contrast; large display numerals maintain $\ge 3:1$.
- **Typography & Numerals:** Self-hosted **IBM Plex Sans** for interface hierarchy (`65–75ch` prose measures, balanced headings) with strict `tabular-nums` on every live clock, average, delta, and solve result. Monospace reserved exclusively for scramble/algorithm notation and move sequences.
- **Spacing, Borders, and Elevation:** Hairline 1px borders (`--border-subtle`, `--border-strong`) separate functional regions without nested card boxing or thick colored accent left/right strips. Interactive popovers and dialogs use soft offset drop shadows (`--shadow-md` / `--shadow-lg`).
- **Motion:** Exponential ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`) at `140–220ms`, immediately collapsed to `0ms` under `@media (prefers-reduced-motion: reduce)`. During an active solve, peripheral UI recedes calmly without jarring layout shifts.

## Core Layout & Interaction Standards

1. **Five Primary Destinations + Utility Settings**
   - Primary workspace destinations: `Timer`, `Algorithms`, `Practice`, `Compete`, and `Progress`.
   - `Settings` opens from a persistent utility button via a native `<dialog>.showModal()` sheet with clean focus capture and restoration.
   - Breakpoints: `<640px` mobile (compact header + readable 5-item bottom bar with safe-area padding), `640px–1023px` tablet, `>=1024px` desktop.

2. **Explicit Input & Overlay Ownership**
   - One application-wide `InputProvider` assigns timing keys (`Space`, `Enter`) exclusively to the single visible, ready timer surface and ensures `keyup` belongs strictly to the surface that initiated the press.
   - All modal dialogs (`Dialog.tsx`) and anchored menus (`Popover.tsx`) register with `InputProvider`, trap `Tab`/`Shift+Tab` inside the active layer, dismiss topmost-only on `Escape`, and restore focus cleanly (falling back to route headings when openers unmount).

3. **Shared Primitives (`src/styles/tokens.css`, `src/styles/base.css`, `src/components/ui/`)**
   - `Button`, `IconButton`, `Field`, `Switch`, `Tabs` (WAI-ARIA roving `tabIndex` + `ArrowLeft`/`ArrowRight`/`Home`/`End`), `ScreenHeader`, `StatusMessage`, `ResultValue`, `PenaltyActions`, `Dialog`, `Popover`.
   - Browser surfaces (`::selection`, `caret-color`, `:focus-visible`, custom scrollbars, `text-underline-offset`) share the exact token palette.
