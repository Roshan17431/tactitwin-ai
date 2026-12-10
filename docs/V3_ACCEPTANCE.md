# V3 verification checklist

At each phase run affected backend/frontend tests, typecheck and build; preserve all V2 tests. Record commands, pass/fail counts, timing, version, unresolved defects and whether manual checks were performed. Do not mark a gate passed until evidence exists.

Final gates:
- Git: original main and v2-upgrade protected; v3-upgrade commit and clean/dirty status factual; no unauthorized push.
- Backend: old 5v5/11v11, all formations, heatmaps, optimizer, synthetic import/export; real adapter with provenance and explicit missing-data behavior; strategies and profiles affect engine; event grouping and paired transitions consistent; deterministic fixed-seed replay; schema bounds and invalid inputs.
- Frontend: old features intact; observed vs simulated labeled; source/frame and transformation visible; strategy/profile controls apply only edited state; branch explorer and synchronized replay; evidence-linked assistant; loading/errors/reset/cancellation and keyboard flows; report prints legibly.
- Playwright: dev and production with real permitted local clip if available, plus synthetic fallback; offline after initial setup; no uncaught browser errors or external requests in offline mode; WebGL fallback. If real data unavailable, explicitly mark real-data gate incomplete, not passed.
- Model: baseline identical comparison zero delta; unchanged optimizer candidate; independent validation seeds; no hardcoded percentages or claims of accuracy; no synthetic-as-real; no public data redistribution without verified permission.
- Benchmarks: comparable V2 hardware/settings, warmup and >=10 warmed requests; report p50/p95 by operation, trial count, memory/payload if measured; new policy/branch/assistant analysis timing; 2D/3D sample cadence and limitations. No silent trial reductions.
- Demo: 90–120 sec, reset and fallback; local start commands verified; empty/error states; evidence and assumptions visible. Export values match engine and carry provenance. Record deferred features and limitations.
