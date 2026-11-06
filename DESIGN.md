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
  cube-outline: "#75857e"
  cube-unoriented: "#819087"
  dark-cube-unoriented: "#52615b"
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
  library-search:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    height: "44px"
  method-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.small}"
    padding: "16px 0"
  case-tile:
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "20px 12px 16px"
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
- **Cube outline:** the shared light/dark sticker outline separates top stickers and OLL side strips, including yellow stickers against the light sheet.
- **Unoriented cube stickers:** a theme-specific muted green-grey suppresses irrelevant permutation colors in OLL recognition diagrams. Yellow marks actual U-color stickers on the top and sides. PLL diagrams retain full face colors. Cube sticker fills are functional recognition data, not additional interface accents.

**The Status Rule.** Color supplements an explicit state label; it never carries timer state alone.

## Typography

IBM Plex Sans, with a sans-serif fallback, is used throughout. The timer and history times use tabular numerals; the scramble remains ordinary text.

- **Display:** the timer uses the frontmatter display role at the default desktop width. Its responsive sizes are recorded below.
- **Headline:** page headings use the headline role, reducing to the compact headline role on narrow phones. Confirmation headings use the dialog title role; Settings uses the headline size with tighter letter-spacing (-0.02em).
- **Title:** section headings use the title role. Empty-state headings are 17px at weight 500.
- **Body:** supporting copy uses the small, body and title sizes (12px, 14px and 15px). Scrambles use the scramble role, reducing to the field size (16px) at 1100px and below. Native settings selects use the field role; compact penalty selects use the body size (14px).
- **Label:** timer status, timer hints, settings descriptions and text actions use the label role (13px). Secondary history metadata uses the metadata role (11px); the timer utility row and application version use the small role (12px). The desktop brand is 24px at weight 650, shrinking to the compact brand role at 1100px; mobile branding is 20px at weight 600. The independent last-solve result is 18px at weight 500. These contextual sizes are intentional parts of the hierarchy.
- **Library:** method rows and stage names use 16px at weight 500, with 13px muted descriptions. Method titles use 30px (27px on phones); case titles use 36px (32px on phones), both at weight 500. Case names and selectable algorithm notation use 20px; notation has 1.9 line-height and wraps without truncation. The small diagram's front marker uses 9px IBM Plex Sans.

**The Stable Digits Rule.** Timer digits use tabular numerals, a single line and no animation.

## Layout

The desktop shell uses a 204px sidebar and a flexible workspace, with 8px frame padding on the right and bottom. A 76px top bar sits above the inset sheet. The sheet has 36px internal padding. The timer workspace splits into a flexible timer column and a 260px history column, with a 36px gap; history has a 28px left inset without a vertical divider. The sheet has no outer border. The Timer opens directly at its scramble and main interaction surface. Inspection is configured only in Settings; no duplicate timer heading, quick toggle or footer is shown.

- At 1600px and above, sheet padding becomes 48px, history becomes 290px, the timer column is capped at 1000px and timer digits use 160px.
- At 1100px and below, the sidebar becomes 160px, sheet padding and column gap become 24px, history becomes 210px and digits use `clamp(68px, 10vw, 125px)`.
- At 800px and below, the sidebar disappears, branding moves into a 60px top bar plus the top safe-area inset and history follows the timer with a top divider. The sheet uses 24px top and horizontal padding, with 24px plus the bottom safe-area inset below, and keeps rounded top corners. Digits use `clamp(80px, 19vw, 140px)`.
- At 480px and below, sheet gutters become 20px, digits use `clamp(78px, 22vw, 100px)` and minute-length values use `clamp(44px, 14vw, 66px)` to fit. Safe-area padding is included at the bottom.

At viewport heights of 740px or less on the stacked layout, timer digits use 80px, timer minimum height becomes 230px and surrounding spacing contracts.

The algorithm library occupies the same sheet, centered at a maximum width of 1200px. Method groups use three text columns, two at 1100px and below, and one at 480px and below. Method details pair ordered stages with a narrower references column, stacking at 800px and below. Case tiles form an auto-filling grid with a 140px minimum column and 16px gaps; phones at 480px and below use exactly two equal columns with 12px gaps. Case detail uses two equal columns with a 48px gap (24px at 1100px and below); at 800px and below it stacks with the viewer first. The cube stage is 340px high, reducing to 300px on stacked layouts and 280px on phones. Search moves below the library heading and becomes full width on phones. The OLL phone toolbar puts Family on its own row; Subgroup shares the next row with a compact Number/Group sort select and a 44px icon-only Favorites control. The same responsive grid and detail layout serve all 57 OLL and 21 PLL cases.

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

Timer and Algorithms share the desktop sidebar. The current destination uses the muted line fill and ink text; other destinations remain transparent with muted text. Each row pairs a Lucide icon with a text label. Settings is a secondary dialog action. At 800px and below, a compact navigation row beneath the brand/theme top bar holds Timer, Algorithms and a Settings icon action; gutters reduce from 24px to 20px on phones. Switching destinations is disabled during an active attempt, with an explicit status message. Library navigation uses Method explorer and Case library buttons with soft teal fill and accent text for the selected view.

### Library search and filters

Search is an unfilled field with a search icon, a thin bottom rule, and a 44px minimum input height. Focus changes the bottom rule to accent and gives the input a 2px accent outline with a 2px offset; touch pointers use 16px input text. Family and subgroup filters remain native selects. OLL adds a compact native Number/Group sort select; its 14 shape groups are browse labels. Favorites uses a star control with an explicit pressed state, accent text and soft teal selection fill; on OLL phones the visible label is hidden while its accessible name remains “Favorites.” Empty states retain a plain heading, supporting text and a reset action rather than introducing a new panel style.

### Methods and case tiles

Method groups are divided text rows, not filled cards: a name, a short muted description and a chevron. Ordered stages retain plain numbering, supporting descriptions and compact family links. Family links visibly distinguish populated case counts from “Overview only”; documented method or family descriptions must not imply available case data or playback.

Case tiles use subtle surface fill, control-radius corners, a transparent border, a compact top-view diagram, a case name and muted subgroup text. On phones their padding contracts to 16px/4px. Diagrams are functional SVGs derived from case state. Both families use yellow U, white D, green F, blue B, red R and orange L; an explicit F marker sits below the front strip. Top stickers have a thin cube-outline stroke in both themes. OLL diagrams retain yellow upper-color stickers and theme-specific unoriented fills, with the same outline on every side-strip sticker. PLL uses full face colors. This reference-palette correction changes no algorithms, coordinates or orientation fixtures. Saved stars supplement the case label.

### Case detail and playback

Case detail pairs a readable recognition diagram and selectable notation with one interactive cube viewer. Its subtle, gently rounded stage has explicit Play, Pause, Reset, Replay and speed controls, plus a text status. Playback starts only on request and pauses when leaving Algorithms; case changes return to their starting state. This motion demonstrates moves and carries no decorative role. OLL completion reports “Last layer oriented · PLL remains” rather than implying a solved cube. Both families share the yellow-up/white-down reference frame; a local adapter clones the SDK sticker materials and reapplies the palette through playback and reset, disposing owned materials when the viewer unmounts. Its experimental 3D-object access must be retested on SDK upgrades. Loading and failure text keep the notation and diagram available. Setup and verification details are expandable; provenance links remain visible and use vector external-link icons.

### Cards / Containers

The borderless inset sheet is the main container. The scramble rests directly on it with transparent background, 8px/0/20px padding and a minimum height of 128px on desktop, 120px on stacked layouts and 110px on short stacked viewports. History is separated by whitespace on desktop and a top rule below the timer on smaller screens. The confirmation dialog uses a thin border, 28px padding and the depth treatment above.

### Settings and inputs

Settings is a native modal dialog, centered by automatic margins on desktop, with an opaque surface, a maximum width of 540px and maximum height of the viewport minus 64px. Its fixed heading uses 28px/28px/20px padding; the inner body uses 28px side and bottom padding and scrolls independently. At 800px and below it fills the viewport, removes its border and radius, includes safe areas and keeps the heading above the scrolling body. Side gutters reduce from 24px to 20px on narrow phones. Closing restores focus to the opener.

Native selects preserve browser interaction and arrows, with surface fill, line border, control radius, 44px minimum height and a 2px accent focus outline offset by 3px. Settings rows pair 15px labels and 13px descriptions with their controls. Switches are semantic switch buttons with 44px by 26px tracks, 20px circular thumbs and 3px padding; checked state moves the thumb right and uses accent, while off uses muted ink. Disabled controls retain the shared 45% opacity. Inspection configuration exists only in Settings. The timer surface itself begins inspection.

### Timer

The timer is a centered interactive surface with a text status, a small status dot and contextual input guidance. Idle, arming, ready, running and stopped states remain text-labeled. Arming uses warning color; ready uses accent on digits and status; running uses accent on status. Inspection adds explicit countdown, warning and penalty states, using accent, warning and danger together with text. A hidden running-time preference replaces digits with a readable label (`clamp(60px, 7vw, 104px)` on desktop). Space and pointer interactions remain visually immediate.

### Penalty result

After a completed solve, compact OK / +2 / DNF buttons appear below the timer, outside its interaction surface. Existing accent/warning/danger tokens carry restrained text color on the subtle surface. Each button is at least 64×44px. A 64px slot (56px on phones) avoids a sudden layout jump. Choices dismiss after a successful write or new attempt, with no arbitrary timeout. Historical edits use a native select only inside expanded History details.

### Timer summaries and scramble preview

Three restrained 12px labels and 21px tabular values show current Ao5, current Ao12 and all-history PB. Missing data uses a dash. They remain subordinate to the large timer. The timer uses up to 168px desktop digits, 21vw phone scaling capped at 140px, and narrower minute/hidden-time roles; a penalty suffix alone never changes the numeric role. The optional preview uses a 240px maximum-width original SVG net, collapsed by default, with actual state-derived stickers and the existing reference palette. No 3D viewer mounts for this tool. Timed input and digits change instantly without authored motion. Navigation lock is announced without shifting the timer's layout.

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
