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
  label:
    fontFamily: "IBM Plex Sans, sans-serif"
    fontSize: "13px"
rounded:
  small: "4px"
  navigation: "6px"
  control: "8px"
  dialog: "12px"
  sheet: "16px"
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
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "16px 20px"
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
- **Surface:** the inset work sheet, buttons and confirmation dialog.
- **Subtle surface:** the scramble panel and keyboard keycaps.
- **Ink / muted ink:** primary information and supporting labels.
- **Line:** sheet borders, navigation fill and history dividers.
- **Warning / danger:** arming or interruption feedback, and destructive action text respectively.

**The Status Rule.** Color supplements an explicit state label; it never carries timer state alone.

## Typography

IBM Plex Sans, with a sans-serif fallback, is used throughout. The timer and history times use tabular numerals; the scramble remains ordinary text.

- **Display:** the timer uses the frontmatter display role at the default desktop width. Its responsive sizes are recorded below.
- **Headline:** page headings use the headline role, reducing to 22px at narrow phone widths. Dialog headings are 20px.
- **Title:** section headings use the title role. Empty-state headings are 17px at weight 500.
- **Body:** supporting content ranges from 12–15px. Scrambles are 18px at weight 450 and line-height 1.9, reducing to 16px at 1100px and below.
- **Label:** timer status, timer hints and text actions are 13px. Secondary history metadata and footer text use 11px; the page footer reduces to 10px on narrow phones.

**The Stable Digits Rule.** Timer digits use tabular numerals, a single line and no animation.

## Layout

The desktop shell uses a 204px sidebar and a flexible workspace, with 8px frame padding on the right and bottom. A 76px top bar sits above the inset sheet. The sheet has 36px internal padding. The timer workspace splits into a flexible timer column and a 260px history column, with a 36px gap; history has a left divider and 28px inset.

- At 1600px and above, sheet padding becomes 48px, history becomes 290px, the timer column is capped at 1000px and timer digits use 160px.
- At 1100px and below, the sidebar becomes 160px, sheet padding and column gap become 24px, history becomes 210px and digits use `clamp(68px, 10vw, 125px)`.
- At 800px and below, the sidebar disappears, branding moves into a 68px top bar and history follows the timer with a top divider. The sheet uses 28px/24px vertical/horizontal padding and keeps rounded top corners. Digits use `clamp(80px, 19vw, 140px)`.
- At 480px and below, sheet gutters become 20px, digits use `clamp(68px, 21vw, 100px)` and minute-length values use `clamp(44px, 14vw, 66px)` to fit. Safe-area padding is included at the bottom.

The timer is the primary touch surface: only it uses `touch-action: none`. Normal text remains selectable and browser zoom remains available. Buttons have a minimum height of 44px. Pointer capability selects touch or keyboard hints.

## Elevation & Depth

Resting surfaces have no shadows. Tonal changes, borders and the inset-sheet silhouette establish depth. The confirmation dialog is the sole elevated surface: its shadow is `0 20px 80px #0003`, over a `#0007` backdrop.

The dialog enters with 8px upward travel into position and opacity over 160ms using `cubic-bezier(.23, 1, .32, 1)`. This animation runs only when reduced motion is not requested. Reduced motion also disables smooth scrolling. Timer digits, scrambles and keyboard operations have no animation.

## Shapes

The sheet uses broad rounded corners, while controls and the scramble panel use smaller gentle curves. Navigation, count badges, keycaps and the dialog use their distinct radii from the frontmatter. Thin borders and dividers organize information; the small circular status dot reinforces the adjacent text label.

## Components

### Buttons

Compact, quiet controls use surface backgrounds, thin line borders and ink text. Icon buttons are 44px squares; text actions have transparent resting borders and backgrounds. Hover feedback is gated to fine pointers with hover capability. Press and hover use soft teal. Disabled buttons use 45% opacity. Keyboard focus uses a 2px accent outline with a 4px offset. Destructive actions use danger text.

### Navigation

A single timer destination sits within the desktop sidebar as a muted filled row. On smaller screens the top bar carries the brand and theme control. Do not introduce speculative destinations.

### Cards / Containers

The inset sheet is the main container. The scramble panel uses a subtle tonal fill, the control radius and a minimum height of 142px on desktop. History remains a divided column or section, without a separate raised card. The confirmation dialog uses a thin border, 28px padding and the depth treatment above.

### Timer

The timer is a centered interactive surface with a text status, a small status dot and contextual input guidance. Idle, arming, ready, running and stopped states remain text-labeled. Arming uses warning color; ready uses accent on digits and status; running uses accent on status. Space and pointer interactions remain visually immediate.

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
