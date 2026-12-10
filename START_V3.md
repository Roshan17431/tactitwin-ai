# TactiTwin 3.0 — Codex starting instructions

This is an ADD-ON planning package, not a separate application.

Keep TactiTwin_Codex_Starter as the primary source folder. Add TactiTwin_3_Upgrade as a secondary source folder. Open the existing project in Codex and use the prompt in CODEX_PROMPT.md. Codex should merge non-conflicting V3 documentation into the primary repository and implement there. Do not replace existing AGENTS.md, code, previous documentation or tests.

The reported verified baseline is branch v2-upgrade, commit e5826ab, clean tree. Verify these facts on the actual checkout before starting (a newer legitimate commit may exist). Preserve both main and v2-upgrade; create v3-upgrade from the verified V2 HEAD, not from main. Never discard local changes, force push, publish data, or rewrite history. If branch already exists, inspect and resume it rather than reset it.

Read AGENTS.md, README, existing architecture and V2 status/demo, then docs/V3_PLAN.md, V3_ACCEPTANCE.md, V3_DATA_SOURCES.md and the current phase. Keep V3_STATUS.md current. Reconcile all proposed filenames and interfaces against the actual implementation. Run tests at each gate. Reserve time for final demo and regression verification.
