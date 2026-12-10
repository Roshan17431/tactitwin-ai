# Upgrade status
V2 started on December 10, 2026, on branch `v2-upgrade` from verified V1 commit `043b8d7`. The primary folder is the active checkout.

| Gate | Status | Evidence |
|---|---|---|
| Baseline v1 | Passed | Clean `main` at `043b8d7`, Pytest 18 passed. Prior V1 browser gate had 9 tests in each Chrome mode. Fresh 5v5 timing below. |
| 7 | Passed | Pytest 20, Vitest 10, Playwright 10, typecheck and build passed. An edited 22-player setup reached the compare API, and 2D/3D retained the same replay time. |
| 8 | In progress | Arrival, lane, space and shot overlays. |
| 9 | Pending | |
| 10 | Pending | |
| 11 | Pending | |
| 12 | Pending | |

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
