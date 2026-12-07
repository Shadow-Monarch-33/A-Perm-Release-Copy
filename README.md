# A Perm

A speedcubing app for timing solves, learning algorithms, training them, and racing friends. It runs in the browser and installs as a PWA.

## Features

- **Solve**: a WCA-style hold-to-start timer with optional 15-second inspection, +2/DNF penalties, sessions, Ao5/Ao12/PB statistics, and random-state scrambles from cubing.js for 16 timed events.
- **Learn**: 15 solving methods broken into stages, with verified case libraries for PLL (21), OLL (57), two-look OLL/PLL, F2L, CMLL and COLL. Each case has a diagram, a 3D playback viewer and a notation guide.
- **Train**: recognition quizzes, algorithm recall, and timed execution practice for individual cases.
- **Race**: live 1v1 battles over WebSockets, Ghost Races against your PB or a friend's shared result, daily challenges, and a community highlights feed.
- **Me**: profile, progress charts, a practice calendar and backup/export. Optional accounts sync across devices; without one, everything stays local in the browser.

## Getting started

Requires Node 22.12+ and npm 11.

```sh
npm ci --ignore-scripts
npm run dev                # app on http://localhost:6002
npm run dev:multiplayer    # optional: local battle server on :6003
```

Other commands:

```sh
npm run typecheck
npm run lint
npm test                   # Vitest unit tests
npm run test:browser       # Playwright browser tests (needs Chrome)
npm run build
npm run test:production    # production build under the real CSP
```

Copy `.env.example` to `.env.local` to configure Supabase accounts and the multiplayer URL. With nothing configured, the app works fully offline as a guest.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, React Router, Tailwind, cubing.js
- **Storage:** IndexedDB and localStorage on the device; Supabase for optional accounts and sync
- **Multiplayer:** Cloudflare Workers with SQLite-backed Durable Objects (see [`worker/`](worker/README.md))
- **Desktop/mobile:** Tauri and Capacitor scaffolds (experimental, see [native compatibility](docs/aperm2/NATIVE_COMPATIBILITY.md))

## Project structure

```
src/
  v3/           current app shell and the Solve / Learn / Train / Race / Me screens
  core/         timer state machine, scrambles, penalties, statistics
  algorithms/   method, stage and case data plus diagrams
  practice/     recognition and recall sessions
  execution/    timed execution practice
  multiplayer/  live battle client
  challenges/   Ghost Race, challenges and the community feed
  accounts/     Supabase auth, sync engine, guest import
  data/         IndexedDB repositories, backup and import
worker/         Cloudflare Worker backend for battles and the community
tests/          Vitest and Playwright tests
docs/           architecture, content sources, deployment and licensing
```

More detail lives in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Algorithm content and sources](docs/ALGORITHM_CONTENT.md) · [OLL](docs/OLL_CONTENT.md) · [Two-look](docs/TWO_LOOK_CONTENT.md) · [Imports](docs/ALGORITHM_IMPORTS.md)
- [Practice](docs/PRACTICE.md)
- [Accounts](docs/ACCOUNTS_IMPLEMENTATION.md)
- [Deployment runbook](docs/DEPLOYMENT_RUNBOOK.md) · [Release guide](docs/aperm2/RELEASE.md)
- [Licensing](docs/LICENSING.md) · [Source rights](docs/SOURCE_RIGHTS_LEDGER.md)

## Credits and references

Algorithm data and conventions draw on [SpeedCubeDB](https://speedcubedb.com/a/3x3), [J Perm](https://jperm.net/algs/pll), the [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/3x3x3_speedsolving_methods), [speedcube.quest](https://speedcube.quest/algorithms/3x3) and [Alg-Trainer](https://github.com/tao-yu/Alg-Trainer) (MIT). Timer interaction was inspired by [csTimer](https://www.cstimer.net/), [CubeTime](https://apps.apple.com/us/app/cubetime/id1600392245), [CubeDesk](https://www.cubedesk.io/) and [Twisty Timer](https://github.com/aricneto/TwistyTimer); no code or assets were copied. Scrambles and 3D playback use [cubing.js](https://js.cubing.net/cubing/) (MPL-2.0). Third-party notices are in `public/THIRD_PARTY_NOTICES.txt`.

## Team

- **[Your name]**: [your role]
- **[Teammate's name]**: [their role]

Designed and directed by the team, built with the help of AI coding tools.
