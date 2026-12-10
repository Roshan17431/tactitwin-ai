# V4 status

Development is on `v4-upgrade`, created directly from the verified clean `v3-upgrade` checkpoint `9dafe5f`. `main` and `v2-upgrade` remain at `e5826ab`.

| Gate | Status | Evidence |
|---|---|---|
| V3 baseline/checkpoint | Verified | Clean branch at `9dafe5f`. Pytest 45 and offline production Chrome 22 passed, with the local Metrica clip. |
| 18 Video-to-Tactics | Manual workflow verified | `cd26080`. Pytest 45, Vitest 19, offline development Chrome 23 and focused production Chrome 1, typecheck and build. Real-footage measurement deferred. |
| 19 Robust Optimization | Verified | `7844332`. Pytest 50, Vitest 19, offline production Chrome 24, typecheck and build. Live cancellation, independent policy matrix and exact replay checked. |
| 20 Threat Intelligence | Verified | `59aaa32`. Pytest 54, Vitest 21, offline production Chrome 26, typecheck and build. Synthetic and real-source threat flows passed. |
| 21 Model Evaluation | Verified | `4763b99`. Pytest 57, Vitest 21, offline development Chrome 28, typecheck and build. Two actual Metrica matches evaluated locally. |
| 22 Training Studio | Verified | `1d62537`. Pytest 57, Vitest 23, offline Chrome 29 in each mode, typecheck and build. Evidence link, keyboard editing, print data and invalidation checked. |
| Final verification | Verified for local scope | Clean-source offline install, 57 Pytest, 23 Vitest, 29 Chrome scenarios in both modes, ten-request benchmarks, 112.3 s rehearsal and visual A4 review. Real-footage gate deferred. |

## Phase 18

The original 45,606-byte synthetic video is 640 × 360, 10 fps and 6 s. Chrome rejected a damaged upload, decoded the local sample, checked a deliberately bad and then corrected calibration mark, and scrubbed to actual presentation time 0.2000 s. Correcting a footpoint and temporarily clearing a goalkeeper verified the import gate. The four-player partial lineup reproduced the corrected positions and imported with zero starting velocity. No video bytes went to FastAPI. Unloading removed the media element. The focused production test took 2.2 s including the annotated workflow and HTTP validation. No real footage was provided. Automatic tracking, real position MAE and ID-switch metrics are deferred. The measured Metrica tracking fallback is still available. [Source and quality protocol](V4_SOURCES.md)

Commands: `pytest -q`, `npm test`, `npm run typecheck`, `npm run build`, offline `TACTITWIN_VERIFY_METRICA=1 npm run test:e2e`, and offline `npm run test:e2e:preview -- video.spec.ts`. Next is the separate multi-policy optimizer.


## Phase 19

The robust solver reused the existing legal geometry search and kept the ordinary optimizer intact. It screened 15 of 225 legal 11v11 candidates on three attack styles, 40 trials per candidate/style. Independent validation used 256 trials per style over 10 s. At seed 1107 the attempted two-player move changed standard from 121 to 118 goals, direct from 119 to 122, and controlled possession from 111 to 117. Worst case rose from 47.27% to 47.66% (bootstrap difference interval −2.73 to +3.13 points), so the solver kept the original positions. Evidence `68c399abe3d827d9`. The worker took 4,099 ms, or 4,153 ms including loopback polling, and the terminal JSON was 7,132 bytes. This was one checkpoint query. The final benchmark collects ten warmed runs.

Commands: `pytest -q`, `npm test`, `npm run typecheck`, `npm run build`, and offline `TACTITWIN_VERIFY_METRICA=1 npm run test:e2e:preview`. Production browser tests confirmed a canceled job exits in the worker and a fresh run's replay returns the exact matrix counts and validation seed. Next is threat intelligence.


## Phase 20

The 11v11 fixture returned 570 cells with 4,371.7 m² of attacker-controlled area and 12.5 m² at proxy ≥0.50. Defence outfield RMS spread was 19.7 m over 10 players. The accessible forward lane targeted A9 with a 0.58 s estimated interception margin. Evidence `3bd25a726dfc5779`. The Metrica source replay reported one measured pass as progressive (+22.05 m), with source completion unresolved. Coach and report cited the setup evidence. No runtime dependencies or calibrated expected threat were introduced.

The first development pass exposed a setup report evidence invalidation when an unrelated replay was created. The scope now follows the selected threat mode. A repeated robust browser check also hit a warm cached job, so its cancellation path now submits a fresh seed. No product metric changed. Commands: `pytest -q`, `npm test`, `npm run typecheck`, `npm run build` and offline Chrome suites with local Metrica verification.


## Phase 21

The frozen no-fit trajectory protocol retained 21 of 46 screened windows from Sample Game 1 (development) and 24 of 51 from Sample Game 2 (holdout). Development exclusions were 14 nearby windows, 10 incomplete lineups and one unconfirmed direction. Holdout exclusions were 21 nearby windows and six incomplete lineups. No matches or normalized windows cross splits. Keeper IDs, quality exclusions, source hashes and selection frame IDs are recorded in the local Model Card. [Source and protocol](V4_SOURCES.md)

| Held-out player error in metres | Constant position ADE / FDE | Constant velocity ADE / FDE | Default simulator ADE / FDE | Valid player samples / endpoints |
|---|---:|---:|---:|---:|
| 1 s | 1.26 / 2.08 | 0.28 / 0.59 | 0.56 / 1.30 | 2,640 / 528 |
| 2 s | 2.26 / 4.03 | 0.85 / 2.07 | 1.88 / 4.56 | 5,280 / 528 |
| 3 s | 3.23 / 5.90 | 1.65 / 4.07 | 3.34 / 7.20 | 7,920 / 528 |

Constant velocity had the lowest held-out player and ball errors at all three horizons. At 3 s the ball ADE/FDE was 11.89 / 17.30 m for constant velocity and 14.22 / 21.42 m for the default simulator over 360 ball samples and 24 endpoints. The default simulator reached 67.3% of 3 s evaluation sample times before termination, with the remaining times scored using a frozen last pose. One held-out match supports a descriptive check. No tuning, generalization estimate or event-probability calibration was performed.

The streaming evaluator reproduced the same scores and config `a47065ed3b073b13` as the original reader. It took 2.007 s internally, 2.14 s process wall time and 58.0 MiB peak RSS according to `/usr/bin/time -l`. An earlier bulk reader used 334.8 MiB peak RSS. The one-match run produced only exploratory scores and skipped calibration.

Commands: `pytest -q`, `npm test`, `npm run typecheck`, `npm run build`, `backend/evaluate.py` on the local manifest, and offline `TACTITWIN_VERIFY_METRICA=1 TACTITWIN_VERIFY_EVAL=1 npm run test:e2e -- --workers=2`. Next is the Training Studio.


## Phase 22

Training Studio selects a narrow, wide or pressing drill from computed geometry. It labels general sessions when the evidence is insufficient or the selected focus has no matching evidence. The drill uses 4, 6 or 8 players, four cones and one ball, with an editable SVG pitch, a scoring observation and a standalone A4 print view. Robust decisions retain their original meaning and interval. Changing the tactical setup invalidates the current drill. [Judge walkthrough](V4_DEMO.md)

## Final regression and rehearsal

- A clean source archive installed Python dependencies from a pinned local wheel directory with sockets restricted to loopback. `pip check` succeeded. `npm ci --offline` installed 172 packages from the local cache. Pytest passed 57 tests, Vitest passed 23, and typecheck and production build succeeded. Health and synthetic tracking worked without the local match and Model Card files. The Pytest output included the test-client dependency's deprecation warning.
- Chrome 157.0.8103.79 ran the same 29 Playwright tests in development and production with two workers and non-loopback connections denied. The final application runs passed in 32.1 s and 28.2 s after the A4 and diagram fixes. An outbound socket probe was denied. Both modes exercised actual local Metrica tracking and Model Card data. The 22 V3 browser scenarios remain included.
- An automated judge-paced 1280 × 800 rehearsal took 112.3 s through the observed match, threat panel, three-style robust result, held-out Model Card, edited drill, coaching report and 5v5 fallback. It logged zero external page requests and zero uncaught browser errors. The final print check fixed Chrome's default Letter size and confirmed both PDFs render as one legible A4 page. Both contain the expected source frame and evidence IDs.
- On the final comparable 11v11 playback check, the 2D sampler counted 132 changes of B4's SVG position in 2.217 s (59.5/s). The 3D sampler counted 125 intervals containing a WebGL draw in 2.217 s (56.4/s). These are short browser activity samples.
- The original 640 × 360, 10 fps, 6 s synthetic video loaded the first presented frame in 145 ms p50 and 207 ms p95 across ten load/unload cycles. Those timings include the browser interaction and local asset load. They measure local decoding and startup. [Rehearsed result](V4_DEMO.md)

## M2 MacBook Air benchmarks

Mac14,2 with Apple M2, 8 GB RAM, macOS 27.0, Python 3.13.0 and Node 22.16.0. The isolated production preview used 256 simulation or validation trials, a 10 s horizon and the V3 fixtures with seeds 2718 (5v5) and 1107 (11v11). Each operation had one warmup and ten measured requests. Timings include loopback HTTP and JSON decoding. Response sizes are uncompressed.

| Mode | Operation | p50 | p95 | Response bytes |
|---|---|---:|---:|---:|
| 5v5 | Simulate | 135 ms | 137 ms | 52,882 |
| 5v5 | Compare | 269 ms | 284 ms | 105,899 |
| 5v5 | Ordinary optimize | 2,001 ms | 2,071 ms | 157,042 |
| 11v11 | Simulate | 287 ms | 289 ms | 73,254 |
| 11v11 | Compare | 607 ms | 609 ms | 146,665 |
| 11v11 | Ordinary optimize | 3,479 ms | 3,537 ms | 234,182 |
| 11v11 | Two strategy variants | 936 ms | 944 ms | 220,354 |
| 11v11 | Attack paths | 698 ms | 703 ms | 672,337 |
| 11v11 | Coach strategy API | 645 ms | 650 ms | 146,822 |
| 11v11 | Spatial analysis | 2.28 ms | 2.50 ms | 13,646 |
| 11v11 | Cached threat snapshot | 1.37 ms | 1.51 ms | 25,796 |
| 11v11 | Three-style robust search | 4,029 ms | 4,449 ms | 6,994 |

Simulation, comparison and ordinary optimization met the respective 11v11 p95 targets of 500 ms, 1 s and 5 s. The robust search screened 15 of 225 options with 40 trials per style, then validated on 256 trials per style. Its measured searches used distinct seeds 1108–1117 to avoid cache reuse. End-to-end figures include 60 ms status polling. Worker-only p50/p95 were 3,987/4,444 ms. Peak backend RSS sampled every 0.5 s was 71.8 MiB in the 5v5 run and 101.2 MiB in the 11v11 run.

```sh
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture defensive-gap --samples 10
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture full-pitch-channel --samples 10 --v3 --v4
```

## Known limitations

- The Video Desk was verified with the original synthetic MP4. Real fixed-camera footage and independent tracker quality measurements were unavailable. The desk is manual, uses four visible corners and a centre landmark, and checks the selected frame. Camera movement that preserves the centre may escape that check. Cropped corners, arbitrary pitch dimensions, automatic detection, dense tracking and airborne ball mapping are outside this assessment.
- The simulator and spatial proxy are uncalibrated. The recorded trajectory evaluation covers one development match and one held-out match. Anonymized player profiles and outfield roles are assumptions. Alternative strategies in an actual match have no observed counterfactual ground truth.
- Training drills use bounded coaching templates and editable diagrams. Their selected metrics and robust evidence describe the setup. Session outcomes are assessed by the coach.
- Raw tracking, the observed clip, the local Model Card and the rendered example reports stay local. The synthetic fallback works from a clean checkout. Vite's raw chunk-size advisory remains for the lazy Three.js view (about 240 kB gzipped). The 2D fallback is available.

## Git delivery

V4 descends directly from `v3-upgrade` at `9dafe5f`. The local `main`, `v2-upgrade` and `origin/main` refs remain at `e5826ab`. The V4 branch and audit are local. The only bundled video is the original generated synthetic fixture, SHA-256 `7278aba8aa22d8783f6b982e382b2d88bba6c30ed7f406e42e447fc1002447f1`.
