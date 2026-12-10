# Phase 8 — spatial intelligence
Implement analytics as reusable pure functions and one versioned API (or existing equivalent).
- Arrival time: approximate movement with distance, speed, reaction and current velocity; use a finite reachable-time model, clamp edge cases. Compute earliest arrival for each team on bounded grid; convert arrival difference to a logistic control score with documented scale. Label heuristic, not calibrated probability. Neutral territory = similar arrival times.
- Passing risk: sample along ball segment, compare ball arrival and defender reachable arrival; report most dangerous interceptor and location. Avoid treating overlapping risk scores as independent probabilities.
- Defensive vulnerability: cluster contiguous attacker-controlled cells near defended goal or high-risk lanes; report location and responsible role only as heuristic.
- Shot quality proxy: distance, opening angle, pressure and keeper position; no label 'xG' unless independently validated.
- UI toggle overlays with legends, actual units, opacity and selected replay frame or setup explicitly labeled. Comparison mode shows before/after, no stale results.
Acceptance: mirror symmetry on mirrored fixture, bounded finite values, control increases locally when defender gets closer, blocking defender raises pass risk in controlled test, heatmap aligns in both orientations, keyboard toggle, no regressions.
