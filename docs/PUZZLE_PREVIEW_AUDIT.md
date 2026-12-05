# Puzzle scramble and preview audit

A Perm's 16 selectable timed events were checked on the local browser. The generator audit also sampled five live scrambles per event and applied each to its matching [cubing.js puzzle](https://js.cubing.net/cubing/scramble/). Each sample produced a non-solved state and reversed to its start. This tests compatibility and state rendering; it does not certify the generator's statistical distribution or the [WCA competition requirements](https://www.worldcubeassociation.org/regulations/#article-4-scrambling) for minimum solving distance. App-generated scrambles are for practice, not official competition scrambles.

- **3×3 and one-handed:** 54 rendered stickers checked from white up and green front, in both 2D and 3D and after refreshing the scramble.
- **Twelve SDK-rendered events:** 2×2, 4×4 through 7×7, all three single-cube blindfolded events, Pyraminx, Skewb, Megaminx and FTO. Browser tests compare the visible player's position with the actual notation, confirm the 3D canvas is ready, and check the 2D switch.
- **Clock:** starts in 2D. Its optional rotating 3D model was compared with both flat faces, all 18 dials, and the pin state before and after flipping.
- **Square-1:** the pinned renderer supports a real 2D diagram only. Its shape and stickers were checked against known positions. The importer checks Square-1 notation, not whether every slash in an arbitrary pasted sequence clears the pieces.
- **3×3 Fewest Moves and Multi-Blind:** not selectable timed events. An upstream Fewest Moves sample was checked separately; no active preview is claimed for either pending event.

Imported Clock and Megaminx moves are no longer mistaken for line numbers. Seven-row Megaminx sheets stay grouped, blindfolded event headers use complete event codes, and malformed notation is rejected before queuing. The preview no longer shows leftover stickers from a previous scramble while refreshing or an apparently solved replacement after an error.

Learn's 219 visible case views are covered by the [algorithm audit](LEARN_VERIFICATION.md). Execution adds a separate browser check of the displayed setup, formula, and 54 sticker positions across all 203 picker cases and all 23 direct-link imported CMLL cases. Unknown case links now ask the user to choose rather than silently opening a different case.
