# TactiTwin AI — repository instructions

## Mission
Build an original, offline-capable football tactical intelligence prototype within a strict six-hour hackathon window. Core demo: load a scenario, edit a defender, simulate the attack, compare the original and modified outcomes, optimize the tactic and replay the results in 2D/3D. Prioritize a working vertical slice over breadth.

## Read first
Read README.md, docs/PRODUCT.md, docs/ARCHITECTURE.md, docs/ACCEPTANCE.md, docs/PLAN.md and docs/STATUS.md before coding. Read the current phase file in docs/phases/. Check existing files and Git status before making changes; preserve existing user work.

## Stack (locked)
React + TypeScript + Vite; SVG tactical editor; Three.js + React Three Fiber + Drei for lightweight 3D; Zustand for state; Python + FastAPI + NumPy for simulation; SciPy optional for optimization only if useful. Tailwind/custom CSS, Lucide icons; Pytest, Vitest and Playwright as available. Local JSON scenario fixtures and browser storage. No DB, login, mandatory external API, cloud, camera, paid assets, or heavy ML training. Use native fetch and Vite proxy for HTTP. Pin working dependency versions and commit lock files when applicable.

## Operating rules
- Start with phase 0; then complete phase 1 onward in order. Proceed without asking for routine decisions. Do not start stretch work until all P0 gates pass.
- Keep a running phase checklist, actual test outcomes, limitations and elapsed time in docs/STATUS.md. Update it at each gate; never mark unverified work complete.
- Develop in small, reversible increments. Validate each phase before moving forward. Fix blockers before adding features; use fallback paths in docs/PLAN.md. Do not delete unrelated files or overwrite user changes.
- Use one authoritative simulation engine. The 2D and 3D views share snapshots. Never hardcode metric results or fabricate AI output.
- All simulations expose seed, trial count, horizon and model assumptions. Use common random seeds for paired comparisons and a separate validation seed bank after optimization.
- Clearly label synthetic scenarios, simulated probability estimates and uncalibrated models. No claims of validated real-world accuracy, professional partnership, or guaranteed win. Call a heuristic shot score a shot-quality proxy, not calibrated xG.
- Treat quantitative model output as data; explanations must reference returned values, not invent numbers. Preserve baseline snapshots immutably.
- Use local original geometry for players/pitch/ball. Do not reproduce proprietary game assets or interfaces. Avoid remote fonts, CDNs and remote model downloads at runtime.
- Run relevant unit tests, typecheck and production build before phase exit. In final 45 minutes prioritize regression checks and demo rehearsal, not new features.
- Never commit secrets. Keep generated data bounded. No destructive Git commands or deployment without authorization.

## Definition of done
A fresh local checkout starts using documented commands. A judge can edit a player, run an actual deterministic/stochastic simulation, inspect quantitative comparison, run optimization, replay original and optimized traces in synchronized views and reset. Tests and performance measurements are recorded honestly. Any unfinished items are marked deferred.

## V2 upgrade

For upgrades on `v2-upgrade`, use [START_V2.md](docs/archive/codex/START_V2.md), [docs/V2_PLAN.md](docs/V2_PLAN.md), and the phase 07–12 files in order. Preserve the V1 fixtures and verify both modes at each gate. Record V2 checks and measurements in [docs/V2_STATUS.md](docs/V2_STATUS.md), leaving the V1 delivery record intact.

## V3 upgrade

Use [START_V3.md](docs/archive/codex/START_V3.md), [docs/V3_PLAN.md](docs/V3_PLAN.md) and phases 13–17 in order on `v3-upgrade`. Keep the V2 checkpoint and synthetic demos available. Record phase evidence in [docs/V3_STATUS.md](docs/V3_STATUS.md). Keep third-party raw or derived tracking data outside Git unless redistribution is expressly permitted.

## V4 upgrade

Use [START_V4.md](docs/archive/codex/START_V4.md), [docs/V4_PLAN.md](docs/V4_PLAN.md) and phases 18–22 in order on `v4-upgrade`. Keep the V3 checkpoint and all fallback workflows. Record measured phase evidence in [docs/V4_STATUS.md](docs/V4_STATUS.md). Process permitted media locally and keep restricted inputs and derivatives outside Git.

## V5 final release

Use [START_V5.md](docs/archive/codex/START_V5.md) and the single [Phase 23](docs/phases/23-tactical-challenge-arena.md) on `v5-final`. Preserve V4 and record final protocol, measured outcomes and rehearsal evidence in [docs/V5_STATUS.md](docs/V5_STATUS.md). Freeze feature work after the final verification.
