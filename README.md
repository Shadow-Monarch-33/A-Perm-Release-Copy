# A Perm

**A local-first speedcubing timer and trainer.** Open it, pick a puzzle, and start solving. You don’t need an account to time solves or practice.

![A Perm Solve workspace with a timer, scramble, and cube preview](docs/screenshots/solve.png)

*Local preview with demo solve data.*

## What you can do

| Workspace | What it does |
| --- | --- |
| **Solve** | Time solves across puzzles, preview scrambles in 2D or 3D, and track sessions, averages, and personal bests. Turn on inspection or record +2 and DNF penalties. Use [Keyboard Cube](docs/KEYBOARD_CUBE.md) to solve a virtual 3×3, or open Special Events for Fewest Moves and Multi-Blind practice. |
| **Train** | Identify cases in Recognition, test your moves in Recall, or time repetitions on a real cube in Execution. |
| **Race** | Play the Daily, try a challenge, or race a recorded solve. With the multiplayer service configured, open a private 1v1 Battle or join by room code. |
| **Social & Profile** | Track your progress locally. With an account and the online services configured, you can sync data across devices, follow cubers, and send Battle invites. |
| **Learn** | **Coming soon in production.** The development preview includes cube notation, an algorithm playground, case sets, and method walkthroughs. Train is separate and remains available. |

| Recognition practice | Keyboard Cube |
| --- | --- |
| ![OLL recognition drill with a cube diagram and answer choices](docs/screenshots/train-recognition.png) | ![Keyboard Cube workspace with a virtual 3×3](docs/screenshots/keyboard-cube.png) |

## Run locally

Use Node.js 22.22+ and npm.

```sh
npm ci
npm run dev
```

Open [localhost:6002](http://localhost:6002/#/solve). On desktop, hold **Space**, release when ready, then press a key to stop. On touch, press and hold the timer, release to start, and tap to stop. You can change inspection and hold settings in the app.

Guest solves are stored in your browser on that device. Use the backup tools before clearing site data or moving to another browser.

### Optional services

- **Multiplayer:** Run `npm run dev:multiplayer` in another terminal. Set `VITE_MULTIPLAYER_URL=http://127.0.0.1:6003` before starting Vite. The development server keeps rooms in memory.
- **Accounts and sync:** With Docker and the Supabase CLI installed, run `supabase start`. Follow the [account setup notes](docs/ACCOUNTS_IMPLEMENTATION.md) to configure the local public client values in your ignored `.env.local`. No backend is needed for guest mode.

## Check changes

```sh
npm run typecheck
npm run typecheck:worker
npm run lint
npm test
npm run build
npm run test:e2e:gate
```

The browser gate starts its own frontend and local Battle service. See the [deployment runbook](docs/DEPLOYMENT_RUNBOOK.md) for hosted configuration, release checks, and post-deploy smoke tests.

## Under the hood

A Perm uses React, TypeScript, Vite, IndexedDB, and [cubing.js](https://js.cubing.net/cubing/). The guest app builds to a static site; Supabase and the Battle worker provide the optional online features.

See [algorithm sources and validation](docs/ALGORITHM_CONTENT.md) and [licensing and third-party notices](docs/LICENSING.md).
