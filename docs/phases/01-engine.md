# Phase 1 — Simulation (70 min)
- Implement scenario validation, seedable RNG, state snapshots, step loop, movement/acceleration bounds.
- Implement attack/defence utility policies, pass target selection, pass flight/interception, shot/keeper/goal and termination.
- Export trace frames, outcome categories, key events. Implement simulated trial metrics and tests; keep data deterministic for same seed.
- Expose scenarios/simulate routes, validate bad input.
Gate: fixture returns finite frame data, valid counts, reproducible seed and at least distinct plausible outcomes across seed banks. Run pytest. If time tight simplify player tactics and fixed-size batched solver; do not fake outcomes.

## Delivery result

The single NumPy engine passed seeded, mirrored and movement tests. The primary fixture returned 83 goals, 172 turnovers and one timeout in the initial 256-trial gate.
