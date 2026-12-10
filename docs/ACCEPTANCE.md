# Acceptance gates
- Clean launch and /api/health response; README commands verified.
- Unit: seeded repeatability; pitch bounds; finite coordinates; one owner; goal/turnover/timeout accounting; no invalid probabilities; trial counts sum correctly; legal movement; optimizer constraints.
- Unit: mirrored symmetry when applicable; interception increases when feasible defender blocks path in controlled fixture. Test optimizer on fixture with known opportunity, but never demand universal improvement.
- Compare: identical states and common seeds produce identical results; baseline untouched; fresh evaluation reported; varying seeds can change stochastic outcomes.
- UI: load scenario, drag player, run compare, get computed values, optimize, show ghost paths, play/pause/seek/reset, switch 2D/3D, change opponent policy if implemented. Keyboard controls and accessible labels where practical.
- Performance: measure local wall-clock p50/p95 for simulation/optimization (include hardware and trials); target 256 trials < 2s, 1,000 optional, optimize < 5s if feasible. Reduce trial budget transparently if needed. Smooth playback target 30fps; do not claim measurements without checking.
- Offline: disconnect network after dependency installation; ensure no CDN/remote LLM/model call at runtime.
- Regression: pytest, frontend test/typecheck/build, browser smoke in available browser. Document commands, pass/fail, actual sample counts and measured times.
- Demo: one clean rehearsal and backup 2D mode, no hardcoded probability or prerecorded-only result. Preserve reproducible fixtures and seed; explain model limitations.

## Delivery evidence

- A clean source copy installed from both locks, launched the development and production entry points, and served the health route. All startup commands are in [README](../README.md).
- Backend tests cover repeatability, trial budget stability, mirrored direction, acceleration and pitch bounds, valid possession, outcome accounting, timed interception, candidate legality, the optimizer's no-gain path and independent validation of a known opportunity.
- Browser tests cover real pointer edits, keyboard nudges, matched original and edited setups, comparison and ranking, reset, shared playback, 3D switching, fallback, settings persistence, overlays, opponent policy, judge mode and connection retry.
- The browser suites ran with non-loopback connections denied. The production flow loaded bundled 3D and ran the local engine under that restriction.
- [STATUS](STATUS.md) records the hardware, sample counts, wall-clock latency and sampled playback rate. [DEMO](DEMO.md) records the rehearsed edit and results live from the engine.
