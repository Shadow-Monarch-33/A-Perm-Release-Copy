# Phase 4D — independent interface review

Reviewed 2026-11-06 against Phase 4C baseline `7856cd5`, method/navigation checkpoint `207ac38` and the subsequent shell/layout working diff. Expected use is one person timing physical cube solves locally, with a growing local solve history; this is not a multi-user backend review.

**What this change does:** Algorithms now opens directly to fifteen methods, with validated CFOP stage links instead of overlapping global shortcuts. The desktop timer gains a reversible compact sidebar, sidebar History, a full-width scramble bar and a lightweight preview at lower-right, while mobile retains stacked content.

**Looks good. Ship within this review's scope after the main verification gate passes.** No unresolved must-fix finding remains in the source and actual captures reviewed. The main verification report owns final full-suite/build totals; this reviewer did not independently execute a browser or production test run.

## Evidence and resolved findings

1. **History disclosure state was lost during responsive reparenting.** Changing a React portal's host recreates its native DOM. The first shell version preserved the confirmation target in React but left `<details open>` solely in DOM state. The resize test failed. History now stores expanded solve IDs, controls `open`, and removes IDs for deleted solves. The targeted test passed after the correction, including an open confirmation moving from desktop to 390×667 mobile, cancellation, expanded scramble retention, clearing and a subsequent solve.
2. **The first keyboard-animation test did not establish keyboard focus ownership.** Calling `.focus()` on the same already mouse-focused toggle does not create a new focus event. Phase 4C correctly treated its next Space as timer-owned. The test now uses actual Tab and Shift+Tab before native Space. The targeted test passed without weakening the timer's pointer-versus-keyboard policy. Reduced motion and keyboard-triggered collapse both compute no layout transition.

These were corrected rather than waived. `work/phase4d/layout-fixes-browser.log` records both targeted passes. Existing mathematical sequences, timer transitions, pointer-focus handler, cube preview geometry and color convention were not changed by the reviewed layout diff.

## Source and interaction assessment

- Navigation order remains Timer → Algorithms → Settings. Collapsed icons retain explicit accessible names and native titles; hidden labels cannot leave clipped visible fragments. The history host is hidden in collapsed mode, removing its controls from interaction rather than merely fading them.
- One History component retains React state while its portal moves between responsive hosts. Its modal effect includes the host, allowing the active confirmation to reopen in the correct host; target identity, save callbacks and persistence stay shared. There are no duplicate History instances or duplicate confirmation IDs.
- Sidebar pointer actions use the existing `--ease-out` curve over 220ms. CSS grid-track interpolation coordinates real width release and workspace reflow; a transition can reverse from its current value. Labels appear after expansion so they do not wrap. Keyboard actions and reduced-motion preference skip layout motion. Timer digits have no animation. This explicit layout transition is justified by the user's sidebar-reflow requirement; no animation dependency was added.
- Scramble generation/locking remains in the original owner. The bar and optional preview consume the same scramble string. Preview loading, disposed-result protection and exact sticker projection are reused. No 3D player is mounted by the timer layout.
- Post-solve actions, statistics, timer enablement and complete/save callback flow remain in their existing components. Sidebar preference normalization accepts only a boolean and preserves legacy/default settings. No solve schema, IDs, favorite namespace, algorithm data or backend was added.
- The method UI renders runnable actions from explicit `collectionRoutes`; a descriptive shared family is insufficient. Only CFOP's available OLL and PLL collections get Full/2-Look actions. Belt retains shared-family explanation without misleading buttons or inherited case counts. Method provenance remains in data/documentation, while case-level source links remain visible.
- Case back controls retain the originating full collection or two-look stage; collection back returns to CFOP, then All methods. Existing internal view-state navigation is preserved proportionally. No new claim of browser URL routing is made.

## Actual visual assessment

Opened representative PNGs produced by the main agent's Chrome run: expanded/collapsed Timer at 1440px; lower-right preview; short-phone 360px Timer; Methods at 1440/390px; CFOP at 1440px and dark 390px; Belt dark desktop; populated History dark desktop; two-look case detail dark phone; and the sidebar transition capture.

- **Reading order:** scramble → dominant timer → quiet statistics; utility/history information sits outside the main timing column. The obsolete breadcrumb and last-layer promotion panel are absent.
- **Grouping and rhythm:** method names and factual descriptions are adjacent; stages use the available width with thin separators; variants stay beside the method heading. No new promotional cards, badges or redundant navigation groups were added.
- **Density:** populated sidebar History is bounded below fixed navigation and scrolls independently. Empty History is a single restrained line. The collapsed rail has aligned icons and no empty history rectangle.
- **Adaptation:** the short phone captures keep the primary timer and statistics in the usable upper content; History follows underneath. Mobile method/case text wraps without horizontal clipping. Long case detail content remains readable and naturally scrollable.
- **Preview:** the compact desktop net occupies lower-right without covering digits, penalty region or statistics in the reviewed captures. Mobile uses a separate optional element rather than an overlapping floating net.
- **Themes:** both light and dark captures preserve legibility, restrained surface distinction and the established font/palette. Functional cube colors remain separate from interface accent colors.

The screenshots show no additional material alignment, overflow or clipping defect in the reviewed states. A transition screenshot is supporting evidence, not proof of physical-device frame pacing.

**Not checked:** physical phones, Safari, VoiceOver, hardware frame pacing, every intermediate animation frame or every possible local-history length. Final full regression and production results must be read from the main verification report; the broad suite was still running when this review was written.

### Final verification handoff

Main verification subsequently completed: 161 unit, 48 browser and 5 production/CSP tests, plus TypeScript, lint and production build. See `VERIFICATION.md` for executed totals and bundle measurements. This handoff note records main-agent results; it does not change the independent review's stated execution limits.
