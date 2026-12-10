# Upgrade status
V2 started on December 10, 2026, on branch `v2-upgrade` from verified V1 commit `043b8d7`. The primary folder is the active checkout.

| Gate | Status | Evidence |
|---|---|---|
| Baseline v1 | Passed | Clean `main` at `043b8d7`, Pytest 18 passed. Prior V1 browser gate had 9 tests in each Chrome mode. Fresh 5v5 timing below. |
| 7 | Passed | Pytest 20, Vitest 10, Playwright 10, typecheck and build passed. An edited 22-player setup reached the compare API, and 2D/3D retained the same replay time. |
| 8 | Passed | Pytest 23, Vitest 10, Playwright 11, typecheck and build passed. Mirrored control grids and lane contacts, controlled blocker, replay-frame validation and two-panel overlays verified. |
| 9 | Passed | Pytest 24, Vitest 10, Playwright 12, typecheck and build passed. Pair feasibility, replay and fresh validation verified. |
| 10 | Passed | Pytest 24, Vitest 13, Playwright 13, typecheck and build passed. Tested favourable, harmful, inconclusive and missing results plus pitch focus. |
| 11 | Passed | Pytest 34, Vitest 13, Playwright 15, typecheck and build passed. CSV/JSON round trip, bounds, bad input, frame choice, required possession/direction and simulated comparison/optimization verified. |
| 12 | Passed | Clean install, Pytest 34, Vitest 13, Playwright 16 in development and 16 in production, typecheck and build passed. Rehearsed both modes and rendered the one-page report. |

## V1 checkpoint benchmark

MacBook Air Mac14,2, Apple M2, 8 GB, macOS 27.0, Python 3.13.0, Node 22.16.0. `.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --samples 10` measured the running V1 production preview at seed 2718, 256 trials, and 10 s horizon. One warm-up preceded each group.

| V1 endpoint | p50 | p95 |
|---|---:|---:|
| Simulate | 148 ms | 150 ms |
| Compare | 298 ms | 300 ms |
| Optimize | 2.178 s | 2.200 s |

The source pack's new files were copied at their documented paths. V1 phase files and delivery records remain in place.

## Phase 7

- Synthetic **Defensive Channel · 11v11** uses a 105 × 68 m pitch and one keeper per team. Formation selectors assign the ordered outfield players to team-relative anchors, keep the goalkeepers fixed, and clear stale results. Saving a setup preserves formation and role edits.
- With seed 1107, 256 trials and a 10 s horizon, ten warmed loopback HTTP samples gave 342 / 351 ms p50 / p95 for simulation and 682 / 684 ms for comparison. The Phase 7 fixture recorded 121 goals and 135 turnovers in that simulation. Full-pitch runs retain the visible 256-trial default.
- Verified on the V1 checkpoint hardware using the V1 regression suite plus full-pitch model and browser checks.

## Phase 8

- Analytics response version 2 uses a 30 × 19 grid. A 2.2-per-second logistic scale converts earliest team arrival-time differences into a bounded control score. The neutral band is within 0.08 of the midpoint.
- Pass risk samples five positions and labels the minimum time margin, potential interceptor and contact location. Connected attacker-controlled cells in the last 44% of the attack direction form up to three gap overlays. The nearest defender is a spatial association.
- The shot look weighs distance, opening angle, nearby pressure and keeper position. Full-pitch shot decisions use this score. The pre-existing small-sided rollout thresholds remain in place.
- The editor labels setup overlays and uses actual snapshots when paused on a replay frame. Split replay can analyze original and edited frames independently.

## Phase 9

- The original single-move path remains available. The 11v11 default searches one or two distinct outfield defenders, each within 3 m and at least 0.85 m from other starting players. Browser cancellation discards the pending response. Server compute is bounded by the requested budget.
- Eight warmed loopback requests for the unchanged 11v11 fixture at seed 1107, 10 s and 256 fresh trials measured 3.186 / 3.291 s p50 / p95. The search screened 19 of 225 feasible options over two policies at 48 trials each. The screening leader had a zero fresh-bank goal-rate change and the result kept the original shape.
- The top three screening alternatives carry goals, turnover rate, completed passes, interceptions and displacement. The final recommendation uses the separate validation comparison only.

## Phase 10

- The tactical coach builds its assessment from the selected comparison or independent validation, including actual rates, seed, trials, interval and adverse metrics. It identifies a forward lane or gap from the setup analytics and can focus the corresponding defender on the 2D pitch.
- Advice comes from deterministic templates. Unavailable values are omitted, and the panel distinguishes sampling variability from model uncertainty.

## Phase 11

- Bounded local CSV and JSON readers validate pitch units, timestamps, fixed lineups, possession and coordinate origin. The bundled 11v11 clip contains 11 sampled frames from a synthetic rollout and is labeled accordingly.
- Source playback, source JSON export and simulation initialization share the chosen snapshot while keeping source and model timelines separate. The normalized export can be reimported. See [TRACKING.md](TRACKING.md) for schema and limits. Observed data support is import-ready and has no real-data validation claim.

## Phase 12 delivery

- A clean source copy installed from the existing locks and passed `pytest -q` (34), `npm test` (13), typecheck, production build, and Playwright (16 in development and 16 in production). The production suite passed again in the primary folder after a print-layout adjustment. `pip check` found no broken requirements.
- Engine, local preview and Chrome ran with non-loopback outbound connections denied. A non-loopback socket check was denied. The 1280 × 800 rehearsal recorded zero uncaught browser errors and zero external page requests. The 11v11 report reproduced the API values and printed as one legible A4 page, rendered and visually inspected.
- A delayed-reimport regression now blocks source controls until the new clip is validated. The replay-and-export round trip includes the delayed response in its browser test.
- The 11v11 rehearsal edit put S. Morgan at (86, 26) m. On screening seed 1107 the goal estimate moved from 43.0% to 42.2%, with a −0.8 pp paired difference and interval −3.3 to +1.7 pp. On independent seed 3177836818 the leader and edited setup both returned 48.4%, so the recommendation kept the edited setup. The original 5v5 fixture was rehearsed separately and its optimizer found a supported move.
- The upgrade is complete on `v2-upgrade` in the primary folder. V1 is preserved on `main` at `043b8d7`. No runtime dependencies were added. Observed tracking validation remains outside the measured scope. The lazy WebGL chunk is about 240 kB gzipped and triggers Vite's raw chunk-size advisory.

### Final warmed API timings

Measured through the production preview on the checkpoint MacBook Air with eight timed HTTP requests and one warm-up per route, a 10 s horizon and 256 simulation/validation trials. Run `.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture full-pitch-channel --samples 8` or select `defensive-gap` for 5v5.

| Mode | Simulate p50 / p95 | Compare p50 / p95 | Optimize p50 / p95 | Screening |
|---|---:|---:|---:|---|
| 11v11, seed 1107 | 284 / 286 ms | 607 / 615 ms | 3.469 / 3.540 s | 19 options, 48 trials per policy |
| 5v5, seed 2718 | 134 / 135 ms | 268 / 270 ms | 1.985 / 2.246 s | 13 options, 96 trials per policy |

See the [90-second walkthrough](V2_DEMO.md) and [tracking format](TRACKING.md).
