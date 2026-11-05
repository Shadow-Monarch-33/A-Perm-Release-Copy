---
name: CubeLab
description: A quiet, framed work surface for physical cube solves.
colors:
  frame: "#f2f5f4"
  surface: "#fff"
  subtle: "#f8faf9"
  ink: "#202b29"
  muted: "#66736f"
  line: "#e7ece9"
  accent: "#146b61"
  accent-soft: "#e5f2ee"
  warning: "#916011"
  danger: "#ae3939"
  dark-frame: "#171c1c"
  dark-surface: "#1d2323"
  dark-subtle: "#202828"
  dark-ink: "#edf2f0"
  dark-muted: "#a0afaa"
  dark-line: "#303a37"
  dark-accent: "#82cbb7"
  dark-accent-soft: "#293d36"
  dark-warning: "#dfba72"
  dark-danger: "#f19a9a"
typography:
  display:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "clamp(76px, 10vw, 152px)"
    fontWeight: 450
    lineHeight: 1.25
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    letterSpacing: "-0.03em"
  title:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  body:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "14px"
  metadata:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "11px"
  small:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "12px"
  field:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "16px"
  empty-title:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "17px"
    fontWeight: 500
  scramble:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "18px"
    fontWeight: 450
    lineHeight: 1.9
  dialog-title:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "20px"
  compact-brand:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "21px"
    fontWeight: 650
  compact-headline:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "22px"
    fontWeight: 600
  label:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "13px"
rounded:
  flush: "0px"
  small: "4px"
  navigation: "6px"
  control: "8px"
  dialog: "12px"
  sheet: "16px"
  switch: "20px"
  circular: "100%"
spacing:
  compact: "8px"
  small: "12px"
  control: "14px"
  medium: "16px"
  mobile: "20px"
  narrow: "24px"
  dialog: "28px"
  section: "32px"
  workspace: "36px"
  wide: "48px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
  button-hover:
    backgroundColor: "{colors.accent-soft}"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 8px"
  navigation:
    backgroundColor: "{colors.line}"
    textColor: "{colors.ink}"
    rounded: "{rounded.navigation}"
    padding: "12px 16px"
  scramble-panel:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 0 20px"
  select:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.field}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "44px"
  switch:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.switch}"
    padding: "3px"
    width: "44px"
    height: "26px"
  switch-checked:
    backgroundColor: "{colors.accent}"
  inspection-toggle:
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
  inspection-toggle-pressed:
    backgroundColor: "{colors.accent-soft}"
  settings-dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
    padding: "0"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "36px"
---

# Design System: CubeLab

## Overview

**Creative North Star: "The Framed Sheet"**

A quiet work surface built around the ritual of holding, releasing and solving. Graphite and green-grey chrome frame one inset sheet; the oversized tabular timer and its exact scramble define the product's visual identity.

The implementation is code-first. Its existing framed-sheet direction (taste seed 72474461) uses restrained color, clear type and flat surfaces to keep repeated timing operations legible.

**Key Characteristics:**
- One inset work sheet within a muted frame.
- Oversized tabular timer with a readable scramble.
- IBM Plex Sans throughout.
- Flat resting surfaces with restrained semantic color.

## Colors

The palette pairs green-grey neutrals with a restrained teal accent. The frontmatter records both themes; `src/styles.css` assigns each theme to the same semantic CSS properties.

### Primary
- **Teal accent:** ready and running status, brand marks, focus outlines and interactive feedback.
- **Soft teal:** control feedback, selection and recoverable error-banner surfaces.

### Neutral
- **Frame:** the app surround and small count backgrounds.
- **Surface:** the inset work sheet, buttons, native selects and dialogs.
- **Subtle surface:** keyboard keycaps and the inactive inspection control; the scramble is unfilled.
- **Ink / muted ink:** primary information and supporting labels.
- **Line:** navigation fill, control borders, history row dividers and the stacked history separator. The outer sheet and desktop history column have no dividing hairline.
- **Warning / danger:** arming or interruption feedback, and destructive action text respectively.

**The Status Rule.** Color supplements an explicit state label; it never carries timer state alone.

## Typography

IBM Plex Sans, with a sans-serif fallback, is used throughout. The timer and history times use tabular numerals; the scramble remains ordinary text.

- **Display:** the timer uses the frontmatter display role at the default desktop width. Its responsive sizes are recorded below.
- **Headline:** page headings use the headline role, reducing to the compact headline role on narrow phones. Confirmation headings use the dialog title role; Settings uses the headline size with tighter letter-spacing (-0.02em).
- **Title:** section headings use the title role. Empty-state headings are 17px at weight 500.
- **Body:** supporting copy uses the small, body and title sizes (12px, 14px and 15px). Scrambles use the scramble role, reducing to the field size (16px) at 1100px and below. Native settings selects use the field role; compact penalty selects use the body size (14px).
- **Label:** timer status, timer hints, settings descriptions and text actions use the label role (13px). Secondary history metadata uses the metadata role (11px); the timer utility row and application version use the small role (12px). The desktop brand is 24px at weight 650, shrinking to the compact brand role at 1100px; mobile branding is 20px at weight 600. The independent last-solve result is 18px at weight 500. These contextual sizes are intentional parts of the hierarchy.

**The Stable Digits Rule.** Timer digits use tabular numerals, a single line and no animation.

## Layout

The desktop shell uses a 204px sidebar and a flexible workspace, with 8px frame padding on the right and bottom. A 76px top bar sits above the inset sheet. The sheet has 36px internal padding. The timer workspace splits into a flexible timer column and a 260px history column, with a 36px gap; history has a 28px left inset without a vertical divider. The sheet has no outer border. The heading pairs the title with one compact inspection/settings row; there is no repeated page footer.

- At 1600px and above, sheet padding becomes 48px, history becomes 290px, the timer column is capped at 1000px and timer digits use 160px.
- At 1100px and below, the sidebar becomes 160px, sheet padding and column gap become 24px, history becomes 210px and digits use `clamp(68px, 10vw, 125px)`.
- At 800px and below, the sidebar disappears, branding moves into a 60px top bar plus the top safe-area inset and history follows the timer with a top divider. The sheet uses 24px top and horizontal padding, with 24px plus the bottom safe-area inset below, and keeps rounded top corners. Digits use `clamp(80px, 19vw, 140px)`.
- At 480px and below, sheet gutters become 20px, digits use `clamp(78px, 22vw, 100px)` and minute-length values use `clamp(44px, 14vw, 66px)` to fit. Safe-area padding is included at the bottom.

At viewport heights of 740px or less on the stacked layout, timer digits use 80px, timer minimum height becomes 230px and surrounding spacing contracts.

The timer is the primary touch surface: only it uses `touch-action: none`. Normal text remains selectable and browser zoom remains available. Buttons and native selects have a minimum height of 44px, except the 26px visual switch whose invisible hit area extends to 44px. Pointer capability selects touch or keyboard hints.

## Elevation & Depth

Resting surfaces have no shadows. Tonal changes, borders and the inset-sheet silhouette establish depth. Native confirmation and settings dialogs are the elevated surfaces: their shared shadow is `0 20px 80px #0003`, over a `#0007` backdrop.

The confirmation dialog enters with 8px upward travel into position and opacity over 160ms using `cubic-bezier(.23, 1, .32, 1)`. This animation runs only when reduced motion is not requested. Reduced motion also disables smooth scrolling. Settings opens fully opaque and centered without entry animation; its inner body scrolls. Timer digits, scrambles, switches and keyboard operations have no animation.

## Shapes

The sheet uses broad rounded corners, while controls use smaller gentle curves. Navigation, count badges, keycaps and desktop dialogs use their distinct radii from the frontmatter. Switch tracks use the switch radius; their thumbs and status dots use the circular radius. Mobile Settings is flush with square corners. Thin borders organize controls and history rows; whitespace separates the unfilled scramble and desktop history column.

## Components

### Buttons

Compact, quiet controls use surface backgrounds, thin line borders and ink text. Icon buttons are 44px squares; text actions have transparent resting borders and backgrounds. Hover feedback is gated to fine pointers with hover capability. Press and hover use soft teal. Disabled buttons use 45% opacity. Keyboard focus uses a 2px accent outline with a 4px offset. Destructive actions use danger text.

### Navigation

A single timer destination sits within the desktop sidebar as a muted filled row. A quiet secondary Settings button opens a dialog rather than changing destinations. On smaller screens the top bar carries the brand and theme control; the page heading keeps Settings within reach. Do not introduce speculative destinations.

### Cards / Containers

The borderless inset sheet is the main container. The scramble rests directly on it with transparent background, 8px/0/20px padding and a minimum height of 128px on desktop, 120px on stacked layouts and 110px on short stacked viewports. History is separated by whitespace on desktop and a top rule below the timer on smaller screens. The confirmation dialog uses a thin border, 28px padding and the depth treatment above.

### Settings and inputs

Settings is a native modal dialog, centered by automatic margins on desktop, with an opaque surface, a maximum width of 540px and maximum height of the viewport minus 64px. Its fixed heading uses 28px/28px/20px padding; the inner body uses 28px side and bottom padding and scrolls independently. At 800px and below it fills the viewport, removes its border and radius, includes safe areas and keeps the heading above the scrolling body. Side gutters reduce from 24px to 20px on narrow phones. Closing restores focus to the opener.

Native selects preserve browser interaction and arrows, with surface fill, line border, control radius, 44px minimum height and a 2px accent focus outline offset by 3px. Settings rows pair 15px labels and 13px descriptions with their controls. Switches are semantic switch buttons with 44px by 26px tracks, 20px circular thumbs and 3px padding; checked state moves the thumb right and uses accent, while off uses muted ink. Disabled controls retain the shared 45% opacity. Inspection uses an explicit On/Off label beside its status dot and a soft teal pressed state.

### Timer

The timer is a centered interactive surface with a text status, a small status dot and contextual input guidance. Idle, arming, ready, running and stopped states remain text-labeled. Arming uses warning color; ready uses accent on digits and status; running uses accent on status. Inspection adds explicit countdown, warning and penalty states, using accent, warning and danger together with text. A hidden running-time preference replaces digits with a readable label (`clamp(60px, 7vw, 104px)` on desktop). Space and pointer interactions remain visually immediate.

### Penalty result

The last-solve penalty control sits below and outside the timer interaction surface, separated by one top rule. It pairs a muted label with an independent tabular effective result and a native OK/+2/DNF select. Inspection penalties remain visible in supporting text when present. The same control appears within expanded history details, with a full-width label and no extra card.

### History

Solve times use 24px tabular numerals at weight 450. Rows use thin bottom dividers, compact metadata and expandable scramble text. The list scrolls within a 470px maximum height on desktop and 340px on smaller screens.

## Do's and Don'ts

### Do:
- **Do** preserve the framed sheet and the timer/scramble hierarchy.
- **Do** use semantic CSS properties so light and dark themes remain consistent.
- **Do** keep state labels, visible focus and comfortable touch targets.
- **Do** keep ordinary text selectable and zoom available.

### Don't:
- **Don't** animate timer digits, scrambles or keyboard operations.
- **Don't** add resting shadows to workspace surfaces.
- **Don't** add decorative cube illustrations or speculative navigation.
- **Don't** use color as the only timer-state signal.
