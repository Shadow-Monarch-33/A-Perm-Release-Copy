# CubeLab Phase 4D — interface architecture and method accuracy

Verified 2026-11-06 in `/Users/ayaanahmed/Desktop/RubixApp`, against Phase 4C baseline `7856cd5`. No training, new algorithms, backend or deployment. The written Phase 4D brief and actual incumbent UI were used after the user confirmed no additional screenshot attachments were needed.

## Delivered and before/after

- **Algorithms:** the methods list is the initial landing. Removed Method Explorer / Case Library tabs, the last-layer promotion panel and global Browse OLL/PLL shortcuts. Method → collection → case is one hierarchy. The populated collections are accessed through CFOP.
- **Method details:** variants sit near the title; ordered stages span the content width. No prominent reference column or fake unpopulated-family action remains. Descriptive family names remain plain text; attribution remains in source/documentation and case-level links.
- **Sidebar:** Timer → Algorithms → Settings order is unchanged. Expanded width is 280px (248px on intermediate desktop); collapsed width is 76px with named icons. Its preference is validated and persistent, defaulting to expanded for legacy records. Mobile retains compact navigation.
- **History:** one stateful History component is portaled beneath desktop navigation or below the mobile timer. Its list scrolls independently within the sidebar; collapsed mode hides its controls. Scramble disclosure, manual penalties, delete/clear confirmation and saved data remain. The empty state is one restrained line.
- **Timer:** full-width scramble header replaces the unused breadcrumb, with exact notation/Copy/New actions. Main timer, contextual penalties and real Ao5/Ao12/PB remain central. The existing accurate net is optional at the lower-right on wide desktop and in normal flow on narrower/short layouts. Its mathematics is unchanged.

## Navigation and data ownership

Paths exercised: main navigation → all methods → CFOP → Full/2-Look OLL/PLL → case; case → originating collection/stage; collection → CFOP → All methods. Family switching is limited to the real OLL/PLL collections within CFOP. Existing collection filters, favorites, previous/next and full-grid scroll restoration remain. Two-look detail returns to the selected stage. Library view state survives a temporary return to Timer.

Navigation still uses the existing internal React state. There was no URL-router/browser-history contract to preserve, and no routing framework or new Back/Forward URL behavior was added. Contextual in-app Back controls never point at the removed Case Library view. Active-attempt navigation locks and Settings focus isolation remain unchanged.

The catalog now distinguishes descriptive `familyIds`/variant relationships from a small explicit `collectionRoutes` applicability registry. Only CFOP OLL and CFOP PLL routes name available verified data and stage prerequisites. No saved solve, ID, duration, scramble, timestamp, IndexedDB schema/version, favorite namespace, dataset, setup, reference color or mathematical fixture changed. The existing version-1 preferences model adds a validated optional `sidebarCollapsed` boolean; invalid/missing values default to expanded without resetting timer settings.

## Fifteen-method audit and Belt

[Full source-backed audit of all fifteen methods](METHOD_AUDIT.md) records stages, approach types, shared families, prerequisites, source availability and limits. CFOP, Roux, ZZ, LBL, Petrus, Belt, Mehta, CFCE, Waterman, Heise, Lau/PseudoFOP, ZB, YruRU, Columns First and Corners First were reviewed. This is an audit of documented descriptions and applicability, **not a new mathematical validation of fourteen complete solving workflows**.

Belt/Equator First legitimately shares ordinary OLL/PLL in documented variants. Its U/D layers need suitable setup/reorientation, orientation exceptions and permutation-parity handling. The corrected page says these workflows are not implemented or validated. It keeps the shared family references as text and removes misleading runnable **Belt orientation → full OLL** and **Belt permutation → full PLL** links/counts. No parity sequences were invented.

Other removed links: **Beginner LBL orientation → full OLL**, **Beginner LBL permutation → full PLL**, and all buttons claiming an unpopulated family has an actionable overview collection. ZZ/Mehta/Columns variant associations remain descriptive rather than gaining executable links. ZZ's alternative finish is correctly named OCLL/PLL after edge-preserving F2L. Columns First clarifies its three-piece column geometry. Lau's latest proposer terminology remains experimental and unchanged. Creator Roux/Waterman pages unavailable during research are identified with reputable fallback sources in the audit.

All 57 OLL, 21 PLL, and 16 shared two-look roles remain under their existing mathematical suites. No algorithms were added or changed, and no extra unique algorithm count is claimed.

## Motion, focus and resize verification

The one new layout animation serves spatial consistency for occasional pointer-triggered sidebar collapse: CSS grid-track transition, **220ms**, existing `--ease-out` (`cubic-bezier(.23,1,.32,1)`). The requested real workspace reflow justifies layout-property animation here. There is no new motion library, scaling or input lock. Rapid reversal retargets the current transition. Labels wait until width is available and never wrap. Reduced-motion and deliberate keyboard-triggered sidebar changes are immediate. Timer digits and high-frequency keyboard operations are not animated.

Phase 4C's pointer-versus-Tab Space policy is unchanged and retested after mouse use of Copy, New, navigation, Settings, History and penalty controls. Native Tab-focused controls keep Space. Settings-only inspection, monotonic timing, arming durations, exact thresholds, independent penalties, storage-failure recovery and statistics remain.

The new resize test found real disclosure loss when a portal host changed: native `<details>` DOM was recreated. Expanded solve IDs are now controlled in History and pruned after deletion. The corrected test passes with an open delete confirmation moving desktop → 390×667, cancel, expanded scramble retained, clear, and another solve. The initial keyboard motion test merely refocused the same mouse-focused node; it was corrected to use actual Tab/Shift+Tab without weakening focus ownership. Both targeted fixes passed before the full regression run.

## Checks executed

All final checks below were executed successfully. Logs retained locally under ignored `work/phase4d/`.

| Check | Result |
| --- | --- |
| TypeScript / ESLint | Passed |
| Unit | 161 passed (3 new) |
| Full Chrome browser regression | 48 passed (6 new) |
| Production/CSP | 5 passed |
| Total | **214 passed, 9 new versus Phase 4C** |
| Static build | Passed; existing large lazy SDK warnings retained |
| Native npm audit | 0 critical/high, 7 existing moderate development-tool advisories |

Baseline: 158 unit and 5 production tests passed before the overhaul. Initial development checks reached an unrelated app sharing old localhost:5173; it was identified and left running. On CubeLab's own 6001 server, 40/42 baseline browser scenarios passed in the first run; the old hardcoded-port touch test and a visual timing scenario then passed their targeted rerun (2/2) before the shell change. Final checks use only the requested port, with no waived failures. The final integrated Chrome run passed 48/48 in one complete run; production passed 5/5. Old navigation assertions were migrated through real CFOP paths; behavior, state/math fixtures and failure tests were retained.

New tests cover method-first absence of redundant UI, all fifteen method overviews and ordered stage identities, explicit applicability gating, Belt's lack of runnable shortcuts, collection/case/stage Back paths and retained subgroup, sidebar reversal/persistence/width release, active timing across collapse, native keyboard ownership, preference validation, responsive history/dialog state and both themes including short phones. Existing production tests now enter collections through CFOP rather than deleted shortcuts.

## Actual browser evidence

**51 PNGs**: 48 Phase 4D visual-matrix views, two fresh before views, and one current touch-emulation capture. Current screenshots cover 360, 390, 768, 1280 and 1440px, both themes; 360/390 matrix heights are **667px**, not only tall phone emulation. Additional views include empty/populated history, preview, expanded/collapsed sidebar, a transition frame, method landing, CFOP, Belt, OLL, PLL, both two-look collections, detail and Settings. These are actual Chrome renders. Grid/phone viewport tests and existing touch emulation are not physical-device testing.

- Timer: [before](before-timer.png) · [expanded light](timer-expanded-light-1440.png) · [expanded dark](timer-expanded-dark-1440.png) · [collapsed](timer-collapsed-light-1440.png)
- Phone: [360×667 timer](timer-expanded-light-360.png) · [390×667 history](history-dark-390.png) · [touch-emulated phone](timer-touch-390.png)
- [Lower-right preview](preview-light-1440.png) · [transition frame](sidebar-transition-light.png) · [populated desktop history](history-dark-1440.png)
- Methods: [desktop](methods-light-1440.png) · [phone](methods-dark-390.png)
- CFOP: [before](before-cfop.png) · [after](cfop-light-1440.png) · [phone](cfop-dark-390.png)
- [Belt](belt-dark-1440.png) · [OLL](oll-light-1440.png) · [PLL](pll-dark-1440.png) · [two-look OLL](two-oll-light-1440.png) · [two-look PLL](two-pll-dark-1440.png)
- [Case detail phone](case-dark-390.png) · [Settings phone](settings-light-390.png)

Before PNGs were freshly captured from the Phase 4C interface before its layout changed, on port6001; CFOP's explanatory text was unchanged by the catalog corrections. Current captures are reviewed, not mockups. Historical screenshot files regenerated by old regression tests are restored to avoid rewriting prior-phase evidence.

Independent assessment: [INDEPENDENT_REVIEW.md](INDEPENDENT_REVIEW.md). Reviewed actual screenshots/source and the targeted fix logs; no unresolved must-fix issue. Its scope does not independently claim execution of the final full suite. The Impeccable detector produced advisory entries for documented historical typography/scrim values and the intentional wide scramble role; no blocking finding. Its stale design sidecar was reported, not silently regenerated.

## Bundles, security and remaining limits

Decimal minified/gzip kB, Phase 4C → 4D:

| Asset | Before | After |
| --- | --- | --- |
| Main | 259.15 / 80.72 | 260.90 / 81.23 |
| CSS | 45.46 / 9.48 | 50.72 / 10.39 |
| Algorithms | 58.37 / 14.92 | 57.37 / 14.75 |
| Viewer wrapper | 3.28 / 1.50 | 3.28 / 1.50 |

Main increases 0.51kB gzip, CSS 0.91kB; the Algorithms chunk decreases 0.17kB. SDK 3D/WASM remains lazy and unchanged. Timer entry and preview retain no eager viewer imports. CSS reflow is bounded to sidebar interaction, not measured duration; live timer and reversal tests pass, but screenshots are not hardware frame-time profiling.

No dependencies, external integrations, telemetry, secrets, new sensitive-data category, authentication or CSP relaxation were added. Search text is React-escaped and persistent values remain validated. Existing dev-only moderate advisories in the typescript-eslint/minimatch chain remain tracked for 2026-12-05 or before public release; no forced update.

Physical phones, Safari, VoiceOver and hardware animation pacing are untested. Fourteen other methods remain documented overviews, not verified runnable workflows. No URL router, new method datasets, training, accounts, deployment or Phase5A work is included.

## Run / commits

`npm run dev` serves **http://localhost:6001/**. Config enforces `port:6001` and `strictPort:true`; a second launch was tested and exited with the real “Port 6001 is already in use” error. Production/CSP stays on independent4173. Chrome confirmed port6001 loads and received a live CSS update without replacing the document or reporting a page error (`work/phase4d/hot-reload.json`). Static `npm run build` creates `dist/`.

Checkpoints: `87536b5` strict port; `207ac38` audited method-first navigation; `2b0af11` sidebar/history/timer layout. Final handover commit and clean working-tree status are supplied with the delivery.
