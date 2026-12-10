# TactiTwin 3.0 — Football tactical intelligence lab

## Objective
Demonstrate a documented real recorded attack, quantify the defensive weakness, compare strategies and player profiles using the same starting state and paired simulations, visualize alternative attack paths, and answer coaching questions with traceable evidence.

## Existing baseline (user-reported, reverify locally)
- v2-upgrade e5826ab; 5v5, 11v11, 4 formations, 256 trials; 570-cell heatmap, two-defender optimizer with independent seed validation; tracking importer, synchronized 2D/3D, A4 report.
- 34 backend tests, 13 frontend tests, 16 Playwright tests in each dev/prod, build/typecheck passed.
- M2/8GB MacBook Air p95 (10 warm requests): 5v5 simulate 136ms / compare 269ms / optimize 1.99s; 11v11 288ms / 606ms / 3.50s. 2D ~60 updates/s, 3D ~56.
- Uncalibrated episode model; deterministic offline coach; synthetic tracking only tested.

## Roadmap
| Phase | Deliverable | Prototype estimate |
|---|---|---|
| 13 | Real tracking adapter, episode picker, source lineage, observed replay | 2–3h |
| 14 | Tactical strategy lab with actual behavior policies | 2–3h |
| 15 | Player attributes, profiles and sensitivity | 1–2h |
| 16 | Counterfactual attack branches, event timelines and uncertainty | 2–3h |
| 17 | Natural-language tactical assistant, integrated judge mode, tests | 2–3h |
Estimates are not guarantees; reduce scope if profiling or data authorization blocks progress. Reserve >=45 minutes for regression and demo. First complete a minimal 13->14->16 vertical slice, while keeping the sequential phase gates and marking any optional work deferred.

## Architecture and integration
Retain existing React/TypeScript/Vite, SVG, Three.js, Zustand, FastAPI/NumPy and actual project conventions. One engine only; parameterize behavior, profiles and stochastic events. Reuse V2 importer, pitch-control analytics, compare, optimizer and report. No database, mandatory external API or model download. Local versioned JSON data only; bounded import and result size. New endpoints/types below are proposals, adapt to existing contracts and version backwards-compatible extensions. Centralized canonical scenario hash includes normalized pitch, ball/player state, policies, profile parameters, engine version and analysis settings. Invalidate stale results, cancel or ignore outdated responses, preserve immutable baseline. Keep recorded and simulation timelines distinct. All derived findings store source scenario/clip/frame, seed, trial count, horizon, model version, and underlying metric or event IDs.

## Model integrity
Use common random streams across paired scenarios (event-keyed where practical; explicitly document divergence/coupling limitations). Goal fraction is simulated frequency, not calibrated xG. Distinguish finite Monte Carlo sampling error, input measurement uncertainty and model misspecification. Fresh independent validation for searched recommendations; do not tune on the holdout. Do not equate one observed sequence with the true counterfactual. All profiles are assumed or measured-with-method; no fabricated player names, identities, skill scores or historical outcomes.

## UX
One coherent workspace: Match Library -> Recorded Replay -> Strategy Lab -> What-if Outcomes -> Coach. Maintain old default demo, accessibility, keyboard controls, 2D/3D and reports. Present progressive disclosure, not clutter. Keep UI visually distinct, no proprietary assets or copied interface. No remote fonts/CDNs or automatic runtime requests. Report provenance and evidence IDs.

## Performance
Benchmark using the same 256 trials, horizons, hardware, seed protocol and warmup as baseline where possible. Record p50/p95, memory and response payload; target 11v11 simulation <=500ms, compare <=1s, optimizer <=5s under comparable warm conditions, not guaranteed. Cap policy comparisons to three and representative branches to three initially; use lazy details, bounded caches, and cancellation. If target missed, profile, optimize or disclose changed budget and timing rather than silently reducing trials. UI must stay responsive.

## Demo narrative
Show a permitted real clip (if unavailable, explicitly synthetic fallback); replay actual movement, choose frame, point out a dangerous passing lane, run baseline and alternate policy, inspect paired results and branch frequencies, ask the coach why, show exact supporting numbers and uncertainty. Export provenance-aware report. No claims of winning matches or professional validation.
