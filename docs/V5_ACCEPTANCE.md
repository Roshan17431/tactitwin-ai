# V5 acceptance / final release gate

Protocol unit tests
- Same initial state and exact constraints B/H/M; unchanged preserved; invalid third defender, >3m, duplicate ID, out-of-pitch and invalid spacing rejected; immutable snapshots.
- Design/evaluation banks disjoint; manifest and commitment canonicalization deterministic; reveal verifies salt/bank and tampered data fails; evaluation never visible to machine search or human preview before both lock.
- Submitted candidates cannot change; repeated evaluation idempotently returns same result, retry uses same bank, new round distinct ID/bank; cancellation/stale results/resource caps.
- Known hand-calculated counts: worst-case/mean ordering, paired differences, inconclusive, human wins, machine wins, unchanged wins, ties, missing outcome. Exact counts and sample denominators; actual winner not hardcoded. No external calibration claim.
- Identical setups give identical seeded results and zero paired effect. Representative replay same engine, policy and seed, terminal outcome matches summary. No selection based on favorable outcome. Actual policy behavior differences verified.
- Receipt round-trip and rerun; no hidden data before reveal or restricted data on export. Source/model limitations visible.

UI/integration
- Judge chooses challenge, edits legal players, locks, machine locks, reveal, switches policies/paired replay, downloads report, resets. Human keyboard route, invalid move errors, cancellation and insufficient/equal results. No fake AI win.
- Run both dev and production Playwright flow, offline and WebGL fallback, all existing tests; typecheck and build. Zero uncaught errors and external page requests in offline rehearsal. Verify no V4 regressions in 5v5/11v11, existing import/analytics/replay/coach/optimizer/report.
- Benchmark existing V4 operations with comparable trial count/hardware and >=10 warmed requests where feasible; separate Arena submission/evaluation and total time, memory if measured. Report actual values not targets.
- Rehearse at least three fixed-bank challenge sessions for correctness plus one newly generated live bank. Do not choose the public round based on the machine winning. Save one explicitly labeled previous receipt as backup; live demo still uses new locked bank. Report any gates unverified/deferred.

Release
- Record exact branch/commit, status, test commands/counts, known bugs, evidence, demo script, fallback, license/provenance and limitations. Preserve V4. No more feature phases.
