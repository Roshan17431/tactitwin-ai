# V4 status

Development is on `v4-upgrade`, created directly from the verified clean `v3-upgrade` checkpoint `9dafe5f`. `main` and `v2-upgrade` remain at `e5826ab`.

| Gate | Status | Evidence |
|---|---|---|
| V3 baseline/checkpoint | Verified | Clean branch at `9dafe5f`. Pytest 45 and offline production Chrome 22 passed, with the local Metrica clip. |
| 18 Video-to-Tactics | Manual workflow verified | `cd26080`. Pytest 45, Vitest 19, offline development Chrome 23 and focused production Chrome 1, typecheck and build. Real-footage measurement deferred. |
| 19 Robust Optimization | Verified | `7844332`. Pytest 50, Vitest 19, offline production Chrome 24, typecheck and build. Live cancellation, independent policy matrix and exact replay checked. |
| 20 Threat Intelligence | Verified | `59aaa32`. Pytest 54, Vitest 21, offline production Chrome 26, typecheck and build. Synthetic and real-source threat flows passed. |
| 21 Model Evaluation | Verified | `4763b99`. Pytest 57, Vitest 21, offline development Chrome 28, typecheck and build. Two actual Metrica matches evaluated locally. |
| 22 Training Studio | In verification | Vitest 23, focused offline production flow passed, typecheck and build. Full rehearsal and regression follow. |
| Final verification | In progress | Running clean-source installation, offline suites, benchmarks and print rehearsal. |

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
