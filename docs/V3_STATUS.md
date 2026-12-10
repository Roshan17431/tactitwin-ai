# V3 implementation status

V3 is developed in the primary folder on `v3-upgrade`, branched directly from the clean V2 HEAD `e5826ab`. Both existing branches remain available.

| Gate | Status | Evidence |
|---|---|---|
| V2 baseline and branch | Passed | Verified the actual V2 HEAD, Pytest 34 and Chrome production 16 passed before application edits. |
| 13 Real Match Intelligence | Verified | Metrica adapter, real local replay and frame-based pairing. Pytest 36, Vitest 13, Chrome 16, typecheck and build. |
| 14 Strategy Lab | Verified | Pytest 39, Vitest 13, Chrome 17, typecheck and build. Baseline count unchanged. |
| 15 Player Intelligence | Verified | Pytest 43, Vitest 13, Chrome 18, typecheck and build. Paired speed sensitivity and controlled pass/shot placement spread. |
| 16 Counterfactual Analysis | Verified | Pytest 45, Vitest 13, Chrome 19, typecheck and build. Exact representative replay reconstruction validated. |
| 17 Interactive Coach | Verified | Pytest 45, Vitest 16, Chrome 21 including local observed match, typecheck and build. |
| Final verification | In progress | Loopback-only regression, report inspection and warmed benchmark. |

For each gate: commit, changed files, test commands and output counts, source provenance/permission, seeds/trials, actual timings, limitations, blockers, deferred scope, next gate.

Phase 13: actual local Metrica episode imported in Chrome. Recorded frame 5761 seeded 22-player simulated pairing with zero identical-setup difference. No external browser requests. See [source and reproduction](V3_DATA_SOURCES.md).

Phase 14: V2 5v5 golden count (83 goals, 172 turnovers, one timeout) retained. 11v11 two-variant strategy run took 981 ms median / 1,031 ms p95 over three warmed requests (256 trials per strategy, seed 1107); final larger sample planned. The standard position comparison controls strategy while the Strategy Lab explicitly varies it. Fixed evidence key normalization for integral horizons.

Phase 15: speed, acceleration, reaction, pass skill and shot-error multiplier are bounded. Three generic archetypes plus manual edits and reset. A controlled one-attribute comparison keeps other attributes and the start snapshot fixed. Defaults retain V2 outcomes. Profile provenance and sensitivity appear in the editor and report. No observed skill estimation.

Phase 16: event summaries for every paired trial, exhaustive outcome/action groups, Wilson intervals, paired transitions, and at most three deterministically selected paired replays. The report carries branch evidence when available. 11v11, 256 paired trials (seed 1107), took 834 ms median / 881 ms p95 over three warmed samples; the measured response was 671,372 bytes (compact JSON, uncompressed).

Phase 17: offline coach routes supported intents to typed API requests or existing results. Browser tests verify real strategy values, deduplication, context invalidation and clarification. The observed coach reports the recorded pass and off-target shot by source time. The match library uses the ignored local clip and retains the synthetic sample path.
