# V3 implementation status

V3 is developed in the primary folder on `v3-upgrade`, branched directly from the clean V2 HEAD `e5826ab`. Both existing branches remain available.

| Gate | Status | Evidence |
|---|---|---|
| V2 baseline and branch | Passed | Verified the actual V2 HEAD, Pytest 34 and Chrome production 16 passed before application edits. |
| 13 Real Match Intelligence | Verified | `75dda73`. Metrica adapter, real local replay and frame-based pairing. Pytest 36, Vitest 13, Chrome 16, typecheck and build. |
| 14 Strategy Lab | Verified | `0b3d60e`. Pytest 39, Vitest 13, Chrome 17, typecheck and build. Baseline count unchanged. |
| 15 Player Intelligence | Verified | `27ccbc1`. Pytest 43, Vitest 13, Chrome 18, typecheck and build. Paired speed sensitivity and controlled pass/shot placement spread. |
| 16 Counterfactual Analysis | Verified | `599097d`. Pytest 45, Vitest 13, Chrome 19, typecheck and build. Exact representative replay reconstruction validated. |
| 17 Interactive Coach | Verified | `e2f5788`. Pytest 45, Vitest 16, Chrome 21 including local observed match, typecheck and build. |
| Final verification | Passed | Pytest 45, Vitest 16, Chrome 22 in development and 22 in production, typecheck and build. Both browser suites ran loopback-only and loaded the local observed clip. |

**Phase 13.** The local Metrica episode imported in Chrome. Recorded frame 5761 seeded a 22-player simulated pairing with zero difference between identical setups. The browser made zero external requests. [Source and reproduction](V3_DATA_SOURCES.md)

**Phase 14.** V2 5v5 golden counts held at 83 goals, 172 turnovers and one timeout. The 11v11 two-variant strategy run took 981 ms median / 1,031 ms p95 over three warmed requests (256 trials per strategy, seed 1107). The position comparison holds strategy constant and the Strategy Lab varies it. Evidence keys normalize integral horizons.

**Phase 15.** Speed, acceleration, reaction, pass skill and shot-error multiplier are bounded. Three generic archetypes support manual edits and reset. A one-attribute comparison holds other attributes and the starting snapshot fixed. Defaults retain V2 outcomes. The editor and report show profile provenance and sensitivity.

**Phase 16.** The engine returns event summaries for every paired trial, exhaustive outcome and action groups, Wilson intervals, paired transitions and up to three deterministically selected paired replays. Reports include available branch evidence. An 11v11 query with 256 paired trials (seed 1107) took 834 ms median / 881 ms p95 over three warmed requests and returned 671,372 bytes of compact JSON.

**Phase 17.** The offline coach routes supported intents to typed API requests or existing results. Browser tests verify strategy values from the live engine, deduplication, context invalidation and clarification. The coach reports the recorded pass and off-target shot by source time. The match library loads the ignored local clip and offers a synthetic fallback.

## Final verification

- A clean source copy installed the pinned Python dependencies and passed `pip check`. It also installed 172 packages using `npm ci --offline` from the local cache. Pytest, Vitest, typecheck and production build passed from that copy and again on the final application code in the primary checkout.
- The final checks used `pytest -q` (45 passed), `npm test` (16 passed), `npm run typecheck`, and `npm run build`. With non-loopback outbound connections denied, `TACTITWIN_VERIFY_METRICA=1 npm run test:e2e` passed 22 tests in 28.6 s and `TACTITWIN_VERIFY_METRICA=1 npm run test:e2e:preview` passed 22 in 26.7 s. A probe confirmed the OS denied non-loopback sockets. The final regression reproduced and fixed a stuck coach loading state when a canceled request's original coordinates were restored.
- The regression suite covers both player counts, all four formations, spatial overlays, two-defender optimization, independent validation, tracking round trips, keyboard controls, synchronized replay, WebGL fallback, retries, cancellation and printed evidence. The model and browser retain the V2 test cases.
- The 1280 × 800 judge rehearsal used Metrica Sports Sample Game 1, period 1, frames 5704–5932. It opened 77 source samples and two recorded events, used frame 5761 for the simulated continuation, and ran through policy comparison, attack paths, coach, report, synthetic 11v11 replay and 5v5 fallback. It logged zero uncaught browser errors and zero external page requests. The one-page A4 PDF was rendered and inspected for legibility. [Rehearsed values and two-minute walkthrough](V3_DEMO.md)
- `main`, `origin/main` and `v2-upgrade` point to `e5826ab`. `v3-upgrade` descends directly from that checkpoint. All V3 commits and the recorded clip are local. The clip is outside Git history.

## Warmed API benchmarks

MacBook Air Mac14,2 with Apple M2, 8 GB RAM, macOS 27.0, Python 3.13.0, Node 22.16.0 and Chrome 157.0.8103.79. These times cover each loopback request through the production proxy, including JSON decode. Ten samples followed one warmup per operation. Each simulation and optimizer validation used 256 trials and a 10 s horizon. Seeds were 2718 for 5v5 and 1107 for 11v11. Response sizes are uncompressed JSON bytes.

| Mode | Operation | p50 | p95 | Response bytes |
|---|---|---:|---:|---:|
| 5v5 | Simulate | 136 ms | 163 ms | 52,427 |
| 5v5 | Compare | 270 ms | 270 ms | 104,989 |
| 5v5 | Optimize | 1,986 ms | 2,034 ms | 155,473 |
| 11v11 | Simulate | 287 ms | 295 ms | 73,094 |
| 11v11 | Compare | 607 ms | 611 ms | 146,345 |
| 11v11 | Optimize | 3,474 ms | 3,508 ms | 233,783 |
| 11v11 | Two strategy variants | 938 ms | 945 ms | 219,875 |
| 11v11 | Attack paths | 696 ms | 704 ms | 671,372 |
| 11v11 | Coach strategy API | 650 ms | 678 ms | 146,502 |
| 11v11 | Spatial analysis | 2.4 ms | 2.7 ms | 13,645 |

The 11v11 p95 targets were 500 ms for simulation, 1 s for comparison and 5 s for optimization. Backend peak RSS sampled every 0.5 s was 73.4 MiB during the 5v5 run and 97.2 MiB during the 11v11 run, including the additional V3 endpoints. The coach row measures the same one-variant request the coach sends.

In the 1280 × 800 11v11 rehearsal, 132 SVG changes in 2.217 s gave 59.6 updates/s. The 3D sampler counted 123 intervals with WebGL draws in 2.200 s, or 55.9 updates/s. These short browser samples measure rendering activity and do not measure display frame rate.

```sh
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture defensive-gap --samples 10
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture full-pitch-channel --samples 10 --v3
```

## Limitations and deferred scope

- The real-data check covers one anonymized 9.12 s episode. Keeper assignments, other roles, possession and direction for the continuation are declared inputs. The sample and local PDF have unspecified redistribution terms and are kept local. Metrica is the only provider-specific adapter. Other providers can use the canonical CSV/JSON format.
- The simulator is uncalibrated. The paired intervals quantify Monte Carlo variability. Strategy comparisons and path frequencies describe the chosen setup and simplified model. Player profiles are assumptions or manual inputs. The optimizer still evaluates selected moves on an independent seed bank.
- The coach is offline and intent-based. Open-ended language modeling, a second provider adapter, full-match analysis and observed player-skill estimation are deferred. The optional WebGL view falls back to 2D when initialization fails. Vite reports a raw-size advisory for the lazy Three.js chunk, which is about 240 kB gzipped.
