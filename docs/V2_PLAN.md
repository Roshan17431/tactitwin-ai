# TactiTwin 2.0 — upgrade plan

## Goal
Turn the existing 5v5 what-if simulator into a larger tactical decision-support prototype without sacrificing the proven workflow. Main demo: load an 11v11 defensive scenario, identify danger using a pitch-control overlay, compare the original and edited setup, optimize up to two defenders, show evidence-linked explanation and synchronized replay. Keep the original 5v5 demo as fallback.

## Non-negotiable constraints
- Existing React/TypeScript/Vite, SVG/Three.js, FastAPI/NumPy architecture stays; adapt to actual paths and schema, no new service or mandatory API.
- Preserve original baseline immutably; paired comparisons use identical event-indexed random streams where feasible; optimizer validation uses independent seeds. Report sampling uncertainty separately from uncalibrated model uncertainty.
- Versions and labels: distinguish synthetic scenarios, imported tracking frames, simulated counterfactuals, heuristic scores and real measured observations. No calibrated xG or proven causal claims.
- Offline-first, bounded compute, local fixtures only; never expose proprietary data or falsely label invented tracking as real.
- Keep a stable branch or checkpoint; do not discard uncommitted changes. Test old and new modes every phase; update docs/V2_STATUS.md with actual results. Reserve at least 45 minutes for rehearsal.

## Roadmap (prototype estimates; adjust after profiling)
| Phase | Deliverable | Budget |
|---|---|---|
| 7 | 11v11 formations and compatible engine | 1.5–2.5h |
| 8 | Pitch control, passing risk, defensive gaps and shot quality | 1.5–2h |
| 9 | Bounded two-defender optimizer, ranked alternatives | 1.5–2h |
| 10 | Evidence-based tactical coach | 45–60m |
| 11 | Tracking import and counterfactual replay | 2–3h |
| 12 | Coaching report, judge mode, regression and rehearsal | 1h+ |

## Gates
Start with measured v1 benchmark (5v5 default 256 trials; record hardware, runtime, seed, and trial count). Measure 11v11 before enabling full default budget; lower trial count transparently if needed, or run computations in a worker/process consistent with existing stack. Never silently reduce accuracy. Provide cancellation/stale response protection. Keep 2D and 3D driven from same snapshots. Use accessible keyboard controls and legible legends. Use feature flags if incomplete.

## Demo priority
If time runs short, finish 7–9 and phase 12 rehearsal first. Phase 10 can initially use deterministic templates. Phase 11 can be deferred instead of claiming real data support. A reliable 5v5 demonstration is preferable to a broken 11v11 one.
