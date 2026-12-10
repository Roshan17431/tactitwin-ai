# Implementation status

| Phase | Status | Evidence |
|---|---|---|
| 0 | Passed | Backend health and Vite proxy returned 200, frontend returned HTML, fixture schema validated, Pytest 1 passed, TypeScript and production build passed. Vitest scaffolded, no frontend tests yet. |
| 1 | Passed | Pytest 10 passed, including seeded repeatability, matched single/batch replay, mirror, movement bounds and lane geometry. Live 256-trial request returned 83 goals, 172 turnovers, 1 timeout and 47 finite replay frames. Invalid trial count returned HTTP 422. Frontend typecheck and build passed. |
| 2 | Passed | Vitest 3 passed, Pytest 10 passed, Playwright 1 passed in Chrome (pointer drag, API-derived result, play/pause/seek/restart/reset). Frontend typecheck and build passed. |
| 3 | Passed | Pytest 15 passed, including an unchanged setup, displacement limit, fresh bank, and a verified improvement on Defensive Gap. Vitest 3 and Playwright 2 passed. Frontend typecheck and build passed. |
| 4 | Passed | Pytest 15, Vitest 3 and Playwright 4 passed. Chrome verified a changing WebGL frame, camera preset, shared seek clock and fallback with WebGL disabled. Typecheck and production build passed. |
| 5 | Passed | Pytest 17, Vitest 5 and Playwright 6 passed. Verified three distinct policy traces, engine-derived overlays, per-scenario local storage, judge mode and synchronized side-by-side 2D playback. Typecheck and production build passed. |
| 6 | Passed | Clean install and startup; Pytest 18, Vitest 5, Playwright 8 in development and 8 in production preview, TypeScript and build passed. Loopback-only rehearsal and latency measurements completed. |

## Verified local launch

- MacBook Air, Mac14,2, Apple M2, 8 GB RAM, macOS 27.0, Python 3.13.0, Node 22.16.0, npm 10.9.2 and Chrome 157.0.8103.79.
- Installed `backend/requirements.txt` into a new virtual environment and ran `npm ci --offline` in a clean copy containing only source, fixtures, docs and locks. Development on port 5173 and production preview on port 4173 passed through the local API proxy.
- Pytest 18 passed and `pip check` passed. Vitest 5 passed, TypeScript passed and Vite built successfully. Playwright passed 8 development and 8 production tests. The production suite and live rehearsal passed again after the camera framing adjustment.
- Ran the frontend and backend along with Chrome under a macOS sandbox profile denying non-loopback outbound connections. A non-loopback socket attempt returned EPERM. The rehearsal observed zero external page requests and zero browser errors.
- An additional maximum-budget API request used 1,000 trials, seed 4294967295 and a 2.05 s horizon. It returned HTTP 200, accounted for all 1,000 trials, and ended the trace at 2.05 s.

## Follow-up Playwright verification

- All 9 browser tests passed in development and production preview with outbound traffic restricted to loopback. Pytest 18, Vitest 5, TypeScript and the production build passed.
- Additional Chrome sessions exercised ball dragging, saved coordinates and settings, both optimizer outcomes, replay speed and event seeking, 3D orbit and zoom, and resetting during a pending simulation. The desktop and mobile checks recorded zero uncaught browser errors and zero external page requests. Touch dragging worked, and the page fit 320 px and 390 px viewports.
- Fixed a decimal comparison that treated an unchanged horizon such as 9.2 s as an edit when the field lost focus. The regression test verifies that leaving the value unchanged preserves results and changing it clears stale results.

## Actual measured benchmarks

Warm production-preview HTTP requests through the Vite proxy. The benchmark excludes one warm-up per route and includes request, response and JSON decoding. The measured input was Defensive Gap, seed 2718 and a 10 s horizon. Comparison and optimization used the S. Morgan edit from the demo.

| Endpoint | Budget | Samples | p50 | p95 |
|---|---|---:|---:|---:|
| Simulate | 256 trials | 20 | 149 ms | 151 ms |
| Compare | 256 paired trials | 20 | 298 ms | 302 ms |
| Optimize | 13 candidates × 96 trials × 2 policies, then 256 paired validation trials and a 256-trial original reference | 20 | 2.167 s | 2.228 s |

Reproduce with `.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --samples 20` while the production preview is running. The optimizer independently evaluated 65 feasible candidates geometrically, shortlisted 13 for rollouts, and validated the leader with seed 350399645. Attack goal probability moved from 40.2% for the edited setup to 31.6% with the recommended move. The 95% paired difference ran from −14.5 to −2.6 percentage points.

At a 1280 × 800 Chrome viewport, the first 2.717 s of the baseline replay showed 144 changed SVG marker transforms (53.0 updates/s) and 162 animation intervals with WebGL draw calls (59.6 updates/s) in separate samples. This measures replay rendering activity over a short sample on the test MacBook. The [demo sequence](DEMO.md) was rehearsed with a fresh pointer edit, independent validation, comparison playback, opponent change, reset and SVG fallback.

## Decisions, elapsed time and limitations

- Started about 22:00 IST on December 10, 2026. Phase 0 exited about two minutes after start.
- Starter directory contained documentation only and had no Git metadata. Dependency locks are included in the workspace.
- Verified setup uses Node 22.16.0 and Python 3.13.0 on Apple Silicon.
- Phase 1 exited about six minutes after start. The passing lane geometry samples five points and ball contacts are swept through each timestep.
- Phase 2 exited about 11 minutes after start. 2D point edits are rounded to 0.1 m.
- Phase 3 exited about 15 minutes after start. Default search evaluated 13 of 65 feasible Defensive Gap candidates over two policies. The default untreated fixture took 2.314 s in one direct Python run and the accepted fresh-bank delta was −16.0 percentage points (95% paired interval −23.0 to −9.1).
- Phase 4 exited about 19 minutes after start. Vite prebundles the 3D dependencies in development to prevent a first-switch reload. The production WebGL chunk is lazy-loaded (~240 kB gzipped) and exceeds the default raw chunk-size advisory.
- Phase 5 exited about 24 minutes after start. Feature work stopped here to protect the verification block.
- Phase 6 exited about 32 minutes after start, including a clean-source launch, loopback-only regression and a repeated demo rehearsal.
- Results are sensitive to the synthetic setup and seed. The engine uses ground-plane ball flight, approximate goalkeeping and no full-match rules. The recorded 3D check used Chrome on this Mac.
- Deferred scope includes real tracking import, first-person camera, calibrated xT and drill generation. Comparison requests recompute on demand rather than reading from a cross-request cache.

## Post-release interface verification · December 11, 2026

- [x] Completed the visual redesign and checked the Sandbox, Arena, 2D/3D replay, responsive layouts and three printable reports. The local implementation and browser verification window ran approximately 13 minutes from preview startup at 02:39 IST.
- [x] Reproduced the recorded 110/256 to 108/256 comparison and retained optimizer decision. The bundled Arena receipt passed independent verification.
- [x] Passed 68 backend tests, 25 frontend tests, TypeScript, production build and all 33 browser scenarios in both development and production. The build retains the existing lazy WebGL chunk-size advisory. Browser measurements cover local Chrome on this Mac. [Capture, timings and rehearsal evidence](SUBMISSION.md#december-11-visual-redesign)

## Repository-only submission · December 11, 2026

- [x] Captured a silent 76-second demonstration, six application screenshots and the independently verified live Arena receipt.
- [x] Rehearsed a fresh Git checkout, installed locked dependencies, ran unit and browser suites and repeated the production benchmark. Local verification and recording took approximately 11 minutes after initial checkout. [Submission evidence](SUBMISSION.md#repository-submission-gate)
