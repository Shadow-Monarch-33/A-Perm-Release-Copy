# Phase 4B design documentation

Outcome: ordinary extension; preserve the incumbent design system. Final review disposition is **ship** in `outputs/phase4b/DESIGN_REVIEW.md`. No approved change introduces a new visual world, palette, font, material, elevation treatment or reusable token. `DESIGN.md` and `.impeccable/design.json` remain untouched.

## Authority and evidence

Read `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, `work/phase4b/direction.md`, the final review, the added two-look components and the appended styles. Compared the incumbent `work/phase4b/before-library.png` with supplied final captures, including `oll-light-1440.png`, `pll-dark-390.png`, `oll-detail-dark-390.png` and `pll-second-stage-1440.png`. The reviewer separately records inspection of all 36 supplied captures. This documentation pass used existing files only; it did not launch a browser or claim a fresh runtime test.

The confirmed local choices are Full/2-Look within OLL/PLL and two numbered stage controls. Their surface-specific arrangement belongs to this extension, rather than becoming a new system-wide composition rule.

## Comparison with the incumbent system

| Area | Finding |
| --- | --- |
| Frame, sheet and material | The established framed sheet and flat resting surfaces remain. Added stage guidance rests on the sheet; no new panel material or shadows appear. |
| Type | IBM Plex Sans remains inherited. New stage controls and guidance use existing 14px/13px sizes; compact two-look case titles use 16px, already present in the library's stage/name hierarchy. Existing detail titles, notation and responsive wrapping are reused. |
| Color | Added CSS uses existing `--muted`, `--accent`, `--accent-soft` and inherited case surfaces. Recognition masking reuses `--cube-unoriented`; no new interface or cube colors are added. |
| Controls | The Variant selector reuses native select styling. Numbered stage controls repeat the existing library navigation's muted resting state and soft-teal selected state with an explicit `aria-pressed` value. Shared button rules retain target size and focus behavior. |
| Collections | The familiar case tile is reused. Small desktop collections use 160–200px columns rather than filling the sheet; at 480px and below they return to the existing two-column phone grid. Long role names wrap. These are local density adaptations. |
| Responsive toolbar | Family, Variant and Favorites share the established toolbar. The phone grid accommodates the added selector and retains the compact icon-only Favorites treatment. This is an intentional local adjustment to the prior full-collection layout. |
| Recognition | EO suppresses top corners and side-strip corner stickers. CP suppresses side-strip edges. These use the existing SVG geometry, muted recognition fill and yellow-up/front-at-bottom convention; CO/EP reuse established recognition treatment. |
| Detail and playback | Stage prerequisites, recognition and partial goals extend the existing information column. One shared lazy detail player remains; mobile keeps the viewer first. The stage goal is passed as the completion label, so partial outcomes remain explicit. No decorative motion is introduced. |
| Method access and identity | CFOP's two-look links reuse text actions. Roles reference existing case IDs and shared favorite state. Full collections continue through the existing detail and diagram components. |

## Documentation disposition

The added stage layout and masking are task-local applications of existing primitives. They do not justify regenerating normative frontmatter or sidecar component examples. The existing system already specifies native controls, flat case tiles, functional cube imagery, selectable notation, semantic color, mobile stacking and request-driven playback.

The document workflow's refresh/overwrite/merge choice is therefore not needed: no replacement of `DESIGN.md` is being proposed or performed. No new token or material requires approval or documentation in the root system files.

## Existing drift retained

Prior session context reports `design-sidecar-stale`, also carried in the direction brief and final review. This pass preserves that reported condition without repairing it. The sidecar still contains the incumbent palette metadata, IBM Plex typography, native select, method row, and full PLL/OLL tile examples; its lack of two-look examples is expected for this ordinary extension and is not treated as a new defect. This pass does not assert a newly diagnosed mismatch where the supplied evidence only reports a stale hint.

The supplied manual detector contains only color/type advisories in pre-existing CSS before the appended two-look block. Its `#0007` backdrop and several responsive/library sizes are already described in `DESIGN.md` prose; the report checks the narrower token ramp. These advisories do not establish new Phase 4B palette or material drift. No unrelated cleanup was made.

Preserved file SHA-256 values:

- `DESIGN.md`: `68c372f15f762c9c0a7430b8151562b2bcbce6749419e125d7d4e256d018e990`
- `.impeccable/design.json`: `c31b51b55a108e8d932dbda323b207547f1eae9eacb90180572a7116025976f5`

Only this documentation report was written by this pass.
