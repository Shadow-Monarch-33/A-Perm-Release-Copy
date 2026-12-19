# A Perm — Open Source, Data Provenance & Licensing Notes

## Repository & Release Stance
- **Main application repository:** Kept **private** during the public beta (`package.json` `"private": true`).
- **Third-party runtime packages:**
  - `react`, `react-dom`, `react-router`, `tailwindcss`, `@tailwindcss/vite` (`MIT`)
  - `lucide-react` (`ISC`)
  - `@fontsource/ibm-plex-sans` (`SIL Open Font License 1.1`)
  - `cubing` / `cubing.js` `0.63.8` (`MPL-2.0 OR GPL-3.0-or-later`; A Perm uses unmodified under **MPL-2.0**, with file-level notice retained in `src/core/cubeGeometry.LICENSE` and `public/THIRD_PARTY_NOTICES.txt`).
  - Full 3×3 primary moves come from [J Perm OLL](https://jperm.net/algs/oll) and [PLL](https://jperm.net/algs/pll). Only move sequences are used. No site code or assets are included.
  - Beginner OLL sequences retained in `src/algorithms/twoLook.ts` are adapted from `tao-yu/Alg-Trainer` (`MIT`, commit `cb95945`).

## Separated GPL-3.0 Algorithm Datasets
The static JSON collections under `public/algorithms/` (`f2l-v1.json`, `cmll-v1.json`, `coll-v1.json`, `oll-v1.json`, and `pll-v1.json`) include curated literal move datasets adapted from **Logiqx/cubing-algs** (`GPL-3.0-only`, commit `24e0b9c505d41e80f51c6eba5fee79e18f5a3ab6`).

Important notes:
1. Fetching these JSON files dynamically over HTTP does **not** automatically eliminate GPL-3.0 obligations.
2. All five JSON datasets remain clearly separated in `public/algorithms/`, retain provenance metadata, ship alongside the full license text in [`public/algorithms/LICENSE-Logiqx.txt`](../public/algorithms/LICENSE-Logiqx.txt), and are attributed in [`public/THIRD_PARTY_NOTICES.txt`](../public/THIRD_PARTY_NOTICES.txt) and `/#/legal/licenses`.
3. The exact modified GPL-3.0 JSON datasets and import validation manifest/scripts are preserved so GPL-3.0 source/modification obligations can be fulfilled directly.
4. **Future licensing cleanup option:** Replacing the `Logiqx/cubing-algs` imported variant datasets with independently curated or permissively licensed case collections remains a clean post-beta option if full permissive licensing is desired across all shipped files.

## World Cube Association (WCA) Independence
A Perm is an independent, unofficial speedcubing tool and is not affiliated with, endorsed by, or sponsored by the World Cube Association (WCA). No WCA trademarks, emblems, or official logos are redistributed.
