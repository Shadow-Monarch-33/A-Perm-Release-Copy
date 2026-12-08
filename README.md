# A Perm

**A speedcubing timer, algorithm library, and trainer.** Start in guest mode with no setup beyond opening the app. Your solves stay on the device by default; accounts and online race features are optional.

![A Perm Solve workspace showing the timer, scramble, and 3D cube preview](docs/screenshots/solve.png)

_Screenshots are from a local preview with demo solve data._

**Keyboard Cube:** Open **Solve → Keyboard** to speedsolve a virtual 3×3 without a physical cube. [Controls and timing](docs/KEYBOARD_CUBE.md).

## What you can do

| Workspace | What it does |
| --- | --- |
| **Solve** | Time multiple puzzles, generate event scrambles, and check the result in a 2D or rotatable 3D preview. The preview opens in 3D when available; Clock opens in 2D with an optional 3D view, and Square-1 uses a readable two-layer diagram. Use optional inspection, apply +2 or DNF, and keep solves organized in sessions. Scramble Options shows the starting hold for each puzzle before the first move. |
| **Learn** | Browse solving methods and verified case collections, including full and 2-look OLL and PLL. Use static diagrams, step through a 3D example, and save favorites. |
| **Train** | Choose a drill before a case loads. Identify cases with the **1–4** keys in **Recognition**, check typed moves by simulating the displayed cube, or reveal and grade yourself in **Recall**, or time repetitions on a real cube and inspect the setup in 3D (default) or 2D in **Execution**. Warm up or revisit missed cases in a 10-question round. Pick up a drill when you switch modes, and retry an execution save without recording a second attempt. |
| **Race** | Start the Daily from Race, build a custom challenge on desktop, join a 1v1 by room code, or race a past solve. On roomy screens, preview a shared ghost or challenge link without leaving the app. Live Battle and Community Highlights require the online service. Publishing a highlight is opt-in. |
| **Social** | Find cubers by handle, manage friends and follows, and act on requests and Battle invites. Getting started takes just a handle; search visibility and sharing are optional. |
| **Profile** (account menu) | Track personal bests, trends, practice activity, and goals. Crop or adjust your photo and edit profile details. Sync, backup, and account management stay in Account & sync in the account menu. |

Learn puts adaptive Quick Case Sets first. A **Basics** section explains cube notation and common triggers, with an Alg Playground to try any algorithm on a 3D cube. The four Core Methods are available; the eleven methods under More Methods are marked **Coming soon**. [See the Learn landing page](docs/screenshots/learn-home-dark.png).

| Learn | Train |
| :---: | :---: |
| ![Learn workspace with a case diagram and algorithm](docs/screenshots/learn.png) | ![Train landing with Recognition, Recall, and Execution choices](docs/screenshots/train.png) |

<details>
<summary>See the 6×6 and Square-1 scramble previews</summary>

![Solve with a full-width 6×6 scramble strip and its rotatable preview](docs/screenshots/solve-6x6.png)

[See the Square-1 scramble diagram](docs/screenshots/solve-square1.png).

</details>

<details>
<summary>See a Recognition drill</summary>

![Recognition drill with a vibrant OLL orientation diagram and numbered case choices](docs/screenshots/train-recognition.png)

[See Train in dark mode](docs/screenshots/train-dark.png) or [see the Execution drill](docs/screenshots/train-execution-dark.png).

</details>

<details>
<summary>See the Race hub</summary>

![Race workspace with Daily and custom challenges, Live Battle, and shared race links](docs/screenshots/race.png)

</details>

<details>
<summary>See the Profile dashboard</summary>

![Profile dashboard with solve statistics, practice activity, and a solve trend chart](docs/screenshots/profile.png)

</details>

<details>
<summary>See Social V1</summary>

| Shared profile | Friends |
| :---: | :---: |
| ![Social profile with sample solve stats and activity](docs/screenshots/social-profile-desktop-dark.png) | ![Friends on a phone](docs/screenshots/social-friends-mobile-light.png) |

See [Discover in dark mode](docs/screenshots/social-discover-desktop-dark.png), the [Social UX redesign and before/after screenshots](docs/social-ux.md) or the [Social V1 setup](docs/social-v1.md) for privacy defaults and local Battle invitations.

</details>

**New worked solves:** [Columns First (Gottlieb’s PCMS variant)](https://mzrg.com/rubik/methods/col3/) and [Corners First (Storer’s route)](https://www.cs.brandeis.edu/~storer/JimPuzzles/RUBIK/Rubik3x3x3/Rubik3x3x3.pdf#page=7). Each has a complete example with verified intermediate states, static diagrams, and 3D replay.

## Run locally

Use **Node.js 22.22+** and **npm**. The committed npm lockfile is the source of truth.

```sh
npm ci
npm run dev
```

Open [localhost:6002](http://localhost:6002/#/solve). No credentials, Docker, or backend are needed for guest mode. On Solve, hold **Space** (or press and hold the timer on touch), release when ready, then press or tap to stop. Change inspection and hold duration in **Settings**.

Under **Solve → Special events**, **3×3 FMC** checks a written solution and scores its move count, while **3×3 Multi-BLD** times one multi-cube attempt and scores it from the cubes you report solved. Profile shows their personal bests, attempt counts, and practice activity from this device. They stay separate from timed solve history and averages.

Browser storage is specific to each device, browser profile, and origin. Use the backup tools in Settings if you need to move guest data or keep a copy before clearing your browser.

### Optional local services

**Battles and Community.** Start the local multiplayer service in a separate terminal, then point the frontend at it. The development backend stores its rooms and feed in memory.

```sh
# Terminal 1
npm run dev:multiplayer

# Terminal 2
VITE_MULTIPLAYER_URL=http://127.0.0.1:6003 npm run dev
```

**Accounts and sync.** With Docker running and the Supabase CLI installed, run `supabase start` from the repo root. Put the API URL and **public** anon or publishable key from `supabase status` in your ignored `.env.local`:

```dotenv
VITE_SUPABASE_URL=http://127.0.0.1:55421
VITE_SUPABASE_ANON_KEY=<local-public-anon-key>
```

Password sign-up asks for a username, display name, email, and password. Log in with either your current username (case-insensitive) or email. In **Account → Profile**, capitalization can change anytime and other username edits are limited to once every seven days. Claiming a username does not publish a Social profile or turn on discovery.

Restart Vite. Local account confirmation and password reset codes arrive in [Mailpit](http://127.0.0.1:55424), not your real inbox. Google and GitHub are disabled unless their OAuth clients, redirect URLs, and frontend flags are configured. See the [account implementation notes](docs/ACCOUNTS_IMPLEMENTATION.md) and the [deployment runbook](docs/DEPLOYMENT_RUNBOOK.md#local-google-and-github-sign-in). Never expose a service-role key or OAuth client secret in a `VITE_` variable.

## Verify changes

```sh
npm run typecheck
npm run typecheck:worker
npm run lint
npm test
npm run build
npm run check:release
npm run test:e2e:gate
npm run test:production
```

Browser tests use Google Chrome locally; CI uses Playwright Chromium. The release gate starts its own frontend and local multiplayer service. The production suite needs a fresh build and tests the built app, including the service worker. For a focused test against your running dev server:

```sh
PLAYWRIGHT_BASE_URL=http://localhost:6002 npm run test:browser -- tests/browser/aperm3-train-workbench.spec.ts
```

Run `npm run test:supabase` separately with the local Supabase stack running.

For development, start Vite with `VITE_PREVIEW_UNRELEASED_WORKSHOPS=1 npm run dev` to open the unreleased lessons. Run their browser suite with `RUN_WORKSHOP_PREVIEW_E2E=1` and `PLAYWRIGHT_BASE_URL` pointing to that dev server.

## Project map

- `src/v3/`: current Solve, Learn, Train, Race, and Social workspaces, plus Profile from the account menu.
- `src/core/`, `src/algorithms/`, `src/practice/`, `src/execution/`: timer logic, cubing.js integration, verified case data, and drills.
- `src/data/`, `src/accounts/`, `supabase/`: local persistence, opt-in sync, database migrations, and account functions.
- `worker/`: Battles and Community API, including the local test server.
- `tests/`: behavior, data validation, and browser regression coverage.

A Perm uses React, TypeScript, Vite, and cubing.js. The guest frontend builds to a static app in `dist/`. For hosted accounts, multiplayer, security headers, and launch checks, follow the [deployment runbook](docs/DEPLOYMENT_RUNBOOK.md). This README describes the source and local setup; it does not assume a live deployment.

See the [puzzle preview audit](docs/PUZZLE_PREVIEW_AUDIT.md), the [Learn cube verification audit](docs/LEARN_VERIFICATION.md), [algorithm sources and validation](docs/ALGORITHM_CONTENT.md) and [licensing and third-party notices](docs/LICENSING.md). When a feature changes a workflow shown here, update the relevant section and recapture its screenshot with demo data as part of that work.

## Credits and references

Algorithm data and conventions draw on [SpeedCubeDB](https://speedcubedb.com/a/3x3), [J Perm](https://jperm.net/algs/pll), the [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/3x3x3_speedsolving_methods), [speedcube.quest](https://speedcube.quest/algorithms/3x3) and [Alg-Trainer](https://github.com/tao-yu/Alg-Trainer) (MIT). Timer interaction was inspired by [csTimer](https://www.cstimer.net/), [CubeTime](https://apps.apple.com/us/app/cubetime/id1600392245), [CubeDesk](https://www.cubedesk.io/) and [Twisty Timer](https://github.com/aricneto/TwistyTimer); no code or assets were copied. Scrambles and 3D playback use [cubing.js](https://js.cubing.net/cubing/) (MPL-2.0). Third-party notices are in `public/THIRD_PARTY_NOTICES.txt`.

## Team

- **[Your name]**: [your role]
- **[Teammate's name]**: [their role]

Designed and directed by the team, built with the help of AI coding tools.
