# TactiTwin 4.0 — from video to evidence to training

## Objective
A coach imports a short fixed-camera clip, converts verified ground-plane coordinates to a tactical snapshot, identifies a dangerous passing lane, compares candidate defender positions against multiple opponent policies, examines uncertainty and produces a targeted training drill. The existing V3 real tracking clip and synthetic 5v5/11v11 demos remain stable fallbacks. Show measured model performance separately from simulated improvement.

## Reported V3 baseline (verify locally)
v3-upgrade 9dafe5f, clean; v2-upgrade e5826ab preserved. 45 backend, 16 frontend and 22 Playwright tests each in dev/prod passed. M2 8 GB, 256 trials, ten warmed requests, 11v11 p95 simulate 295 ms, compare 611 ms, optimize 3.51 s. Recorded anonymized Metrica 9.12 s clip local only. Model uncalibrated, player profiles assumed, assistant offline intent-based.

## Scope and order
| Phase | Minimum reliable deliverable | Estimated time |
|---|---|---|
| 18 | Fixed-camera video calibration, tracking suggestions/corrections, import gate | 3–5h |
| 19 | Multi-opponent robust two-defender search | 2–3h |
| 20 | Threat proxy and spatial/team metrics | 1–2h |
| 21 | Reproducible evaluation harness, held-out results if sufficient data | 3–5h |
| 22 | Evidence-linked training drills and final demo | 1–2h |
Estimates assume V3 works and permissioned inputs ready; CV/model fitting may take longer. Minimum scope first, no all-day dependency installs; reserve 45–60 minutes for tests and rehearsal. If time constrained finish manual-assisted video import, robust optimizer, descriptive evaluation, one drill template; document deferred features. Never hold up stable demo for an optional detector.

## Architecture
Reuse FastAPI/NumPy authoritative engine, React/TypeScript/Vite, SVG, R3F/Three.js, state store, importer, report and coach. Optional local video module with lazy dependencies and separate job lifecycle; no heavy work in request/render loop. Add compatible schema versions with defaults preserving existing fixtures. Core simulator starts without CV dependency or model weights. Use bounded files, clip duration/resolution, worker memory/time, cancellation and cleanup; avoid base64 video in JSON. Source IDs, frame timestamps, coordinate units, provenance and quality flags persist into derived results. Config hashes cover source snapshot, policy set, profiles, engine and parameter versions; invalidate stale results. Baseline immutable. Live uploads remain local, no remote inference, no face recognition or identity inference.

## Expected user workflow
1. Video Desk: load 5–15s owned/permissioned fixed-camera video; mark four-plus pitch points, verify reprojection, label teams/ball and correct missing tracks.
2. Tactical Lab: select eligible frame, show threat/control and compactness; choose multi-policy defense search.
3. Evidence: compare unchanged/optimized under each opponent policy on fresh seeds; show bounds, worst-case and tradeoffs.
4. Model Card: view actual fit/evaluation datasets, held-out errors, missing data and limitations.
5. Training Studio: generate drill from selected evidence, print a diagram and coaching checklist.

## Performance and integrity
Keep default 256-trial V3 simulation/compare comparable; target p95 <=500ms/1s, ordinary optimize <=5s on same M2. Robust search is separate: cap total candidates, policies and trials; target responsive cancellable progress and measured time, not a promise. Video processing offline batch at sampled fps and evaluation CLI offline; measure time, peak memory (if available), payload and results. Do not silently lower trials. Preserve all V3 tests. Use independent search/evaluation seeds and avoid selecting on holdout. Simulated goal fraction is not calibrated xG or causal evidence; never claim a general real-match improvement. Record what was actually measured.
