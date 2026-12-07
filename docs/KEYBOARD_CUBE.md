# Keyboard Cube

Open **Solve → Keyboard** or visit `/#/solve/keyboard` in A Perm. The mode uses the existing cubing.js 3D player and cube state engine, with no camera or extra dependencies.

- Press **Space** or **Scramble** to watch the 3×3 scramble, including whole-cube regrips. It finishes white-center up and green-center front, then arms the solve. Reduced-motion mode skips the animation. Inspection can be enabled in this mode without changing the physical timer's inspection toggle. The countdown turns red with six seconds left, and Keyboard Cube plays a chime at that point if inspection warnings and sound are enabled in Settings.
- Rotate the cube with the on-screen keymap. The timer starts on the first layer move and stops automatically on the solved state, even if the cube is rotated. Whole-cube rotations before the first turn don't start the clock.
- Use the physical QWERTY key positions (e.g. **I/K** for R/R′, **J/F** for U/U′). **Keymap** stays visible beside the cube or below it on narrow screens. It lists face turns, rotations, wide moves and slice moves, and doubles as clickable controls on touch screens.
- **Escape** or **Cancel** discards an unfinished attempt. Use **History** in the upper-right corner to see completed keyboard attempts and their inspection penalties.

Keyboard Cube history is stored locally for the current guest or account on this browser (up to 100 results). It does not sync, appear in physical solve history or profile stats, alter the current physical scramble, or consume imported scrambles. It is not included in the physical timer's exports.

The workflow and public shortcut conventions were researched from [csTimer](https://www.cstimer.net/). The implementation is A Perm code, not a copy of csTimer's GPL source.

![Keyboard Cube in A Perm after applying a scramble](screenshots/keyboard-cube.png)
