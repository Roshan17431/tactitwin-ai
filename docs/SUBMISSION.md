# TactiTwin V5 submission verification

[README](../README.md) · [Judge demo](V5_JUDGE_DEMO.md) · [Architecture](ARCHITECTURE.md) · [Verified release history](V5_STATUS.md)

## Scope and checkpoint

This pass polishes the existing 11v11 release. `submission-polish` starts from `7b08c43`, the latest verified `v5-final` commit. Authenticated GitHub inspection confirmed that the private repository's default branch already pointed to the same commit at the start. The older warning about a V2 default branch was out of date.

The browser audit at 1440 × 900 and 1280 × 800 found that source controls displaced the primary pitch and the most prominent action was optimization. The Sandbox now emphasizes the initial simulation, the paired comparison after an edit and optimization after a comparison. The pitch and inspector come first. Evidence, coaching, and source tools have separate groups. The Arena keeps its original judge workflow, with the sealed test bank, movement rules and comparable results visible. The final layout was inspected at desktop and tablet widths and checked for overflow at 390 px.

The visible pitch markings use the same dimensions in SVG and 3D. The Sandbox releases WebGL when hidden and cancels its pitch overlay requests. A regression checks that returning restores the same replay time. Static source previews use their own frame. The Arena's cancellation display guards against a late polling response. Numerical model rules, trial budgets, acceptance thresholds and API contracts were preserved.

## Capabilities exercised

| Area | Release scope and evidence |
|---|---|
| 11v11 Sandbox | Bundled 22-player fixture, four formations, pointer and keyboard placement, profile sensitivity, saved setups, seeded simulation, matched comparison and constrained optimization. |
| Pitch and replay | Pitch control, pass risk, gaps, shot-quality proxy and threat. Same-clock side-by-side 2D, orbitable 3D with camera presets, event seeking, ghost paths and SVG fallback. |
| Tactical analysis | Matched strategy variants, multi-policy robust validation, paired attack-path groups, and clear no-improvement results. |
| Local coaching | Evidence-scoped coach and question panel, editable Training Studio, printable coaching and drill reports. |
| Tracking and Video Desk | CSV/JSON source playback and export where permitted. Full lineup required for a simulated continuation. Video is manually calibrated and reviewed. Synthetic local video used for the integration check. |
| Model Card | Optional local trajectory scores and baseline comparison. A clean checkout shows the explanatory empty state. No event calibration or wider accuracy claim. |
| Arena | Live design/lock/reveal, cancellation and retry, common evaluation draws, paired replay, drill when evidence supports it, recorded backup and receipt reproduction. |

Automatic player detection, calibrated event probabilities and claims of generalization remain outside this release. The arena is a trusted-local audit protocol. Its commitment verifies a disclosed bank and manifest.

## Screenshot and result record

The four WebP images in [the README](../README.md) are captures from the production build on the M2 MacBook Air. They were compressed without editing the rendered contents. They use only the bundled synthetic scenario.

- **Sandbox comparison.** Repositioned B4 from `(88, 23)` to `(86, 26)` m. Balanced defence, Standard attack, seed 1107, 256 paired trials, 10 s. The original conceded **110/256** and the edit conceded **108/256** (43.0% and 42.2% displayed). The absolute difference was **−0.8 percentage points**, with a paired 95% interval from **−3.3 to +1.7** points. The interface displayed an inconclusive result.
- **Optimizer.** Seed 1107 for screening and **3177836818** for independent validation. The screening leader moved B10 from `(78, 50)` to `(76.5, 50)` m. The current setup and screening leader both conceded **124/256** on the validation bank, with a paired interval from **−1.9 to +1.9** points. The optimizer kept the current setup.
- **Arena.** Fresh round `3901fbba` used Standard, Direct and Controlled possession. The worst-case result was **126/256** (49.2% displayed) for all three. The unchanged and simulator entries shared first rank at an equal mean and displacement. The unselected fresh round returned a **tie**. The browser verified the lock and the CLI independently reproduced the downloaded receipt. A fresh round can produce a different result.

## Regression and startup

Before polish, the verified V5 checkpoint passed 68 Pytest, 25 Vitest, typecheck, the production build and 32 production Playwright scenarios. Final results, clean checkout details and timing are recorded below once measured.

## Submission access and provenance

The GitHub repository is private. Reviewer entitlements and event-specific rules could not be verified without the judging venue or reviewer details. The user can review the local polish branch before deciding whether to publish it. This pass makes no remote or visibility changes.

The workspace's local Metrica inputs and evaluation artifacts were used only for the optional regression pass. The README captures use project-generated geometry and the synthetic fixture. There is no standalone code license in the repository. See [credits and source terms](V3_DATA_SOURCES.md) and [the local evaluation protocol](V4_SOURCES.md).
