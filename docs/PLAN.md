# Six-hour schedule (strict wall-clock budget)
| Phase | Clock | Minutes | Exit gate |
|---|---|---:|---|
| 0 | 0:00–0:15 | 15 | Docs, skeleton, dependencies, health |
| 1 | 0:15–1:25 | 70 | Working simulation and tests |
| 2 | 1:25–2:20 | 55 | Editable 2D vertical slice |
| 3 | 2:20–3:25 | 65 | Comparison and tactical optimizer |
| 4 | 3:25–4:20 | 55 | Shared 3D playback |
| 5 | 4:20–5:15 | 55 | Ghosts, overlays and demo polish |
| 6 | 5:15–6:00 | 45 | Verification, README and rehearsal |
Total: 360 min. No extra prep outside six-hour budget is assumed.

Read matching docs/phases file. At a missed gate, repair core or use fallback. Do not carry more than one unfinished phase; discard optional scope. If engine is slow, reduce trial count and candidates, show actual numbers. If R3F fails, use built-in procedural geometry or stable 2D with perspective isometric projection; disclose fallback; never label projected 2D as true 3D. If CSS library fails, use plain CSS. No mandatory external data or API. Reserve final 45 minutes regardless. If multiple contributors are available, frontend and backend may run in parallel only against the frozen API schema; integrate early. One Codex session can follow sequentially.

## Execution

All phases were run in order. Feature work stopped after Phase 5, ahead of the scheduled cutoff, and Phase 6 was used for regression checks, clean setup, offline rehearsal and delivery. See [STATUS.md](STATUS.md) for elapsed time and gate evidence.
