# TactiTwin V5 submission verification

[README](../README.md) · [Judge demo](V5_JUDGE_DEMO.md) · [Architecture](ARCHITECTURE.md) · [Verified release history](V5_STATUS.md)

## Scope and checkpoint

This pass polishes the existing 11v11 release. `submission-polish` starts from `7b08c43`, the latest verified `v5-final` commit. `c6cf7f8` identifies the application code and screenshot set tested from the clean clone. Before the submission update, the private repository's default branch was at `7b08c43`.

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

The four original WebP captures in [docs/images](images/) record the production build on the M2 MacBook Air. They were compressed without editing the rendered contents. They use only the bundled synthetic scenario.

- **Sandbox comparison.** Repositioned B4 from `(88, 23)` to `(86, 26)` m. Balanced defence, Standard attack, seed 1107, 256 paired trials, 10 s. The original conceded **110/256** and the edit conceded **108/256** (43.0% and 42.2% displayed). The absolute difference was **−0.8 percentage points**, with a paired 95% interval from **−3.3 to +1.7** points. The interface displayed an inconclusive result.
- **Optimizer.** Seed 1107 for screening and **3177836818** for independent validation. The screening leader moved B10 from `(78, 50)` to `(76.5, 50)` m. The current setup and screening leader both conceded **124/256** on the validation bank, with a paired interval from **−1.9 to +1.9** points. The optimizer kept the current setup.
- **Arena.** Fresh round `3901fbba` used Standard, Direct and Controlled possession. The worst-case result was **126/256** (49.2% displayed) for all three. The unchanged and simulator entries shared first rank at an equal mean and displacement. The unselected fresh round returned a **tie**. The browser verified the lock and the CLI independently reproduced the downloaded receipt. A fresh round can produce a different result.

## M2 MacBook Air benchmark

Mac14,2 with Apple M2, 8 GB RAM, macOS 27.0, Python 3.13.0, Node 22.16.0. Local production proxy with outbound traffic blocked. Each operation had one warmup and ten measured runs. The common budget was 256 trials and a 10 s modeled horizon. The ordinary comparison used B4 at `(86, 26)` m. The Arena used fresh banks and B4 at `(86.5, 25)` m. Times include loopback HTTP, decode and status polling where applicable. Arena excludes editing time.

| Operation | p50 | p95 |
|---|---:|---:|
| Single simulation | 285 ms | 290 ms |
| Paired comparison | 608 ms | 690 ms |
| Ordinary two-defender optimization | 3.70 s | 4.59 s |
| Paired strategy variants | 939 ms | 947 ms |
| Attack-path grouping | 699 ms | 777 ms |
| Coach strategy query | 647 ms | 653 ms |
| Spatial analysis | 2.40 ms | 2.56 ms |
| Cached threat snapshot | 1.32 ms | 1.53 ms |
| Three-style robust optimization | 4.09 s | 4.59 s |
| Arena simulator submission | 3.23 s | 3.51 s |
| Arena common evaluation | 1.87 s | 2.11 s |
| Arena end to end | 5.23 s | 5.32 s |

The earlier 11v11-only checkpoint measured 5.31 s p95 for the same Arena workload. The current result is comparable. Ordinary optimization was slower than the earlier 3.54 s p95 in the archived 11v11 run, with the same engine code and settings. These small local samples describe latency on this machine. The polish reduces off-screen browser work, and these requests measure backend latency.

A separate Chrome playback sample saw 132 position updates in 2.217 s in SVG (**59.55/s**) and 126 WebGL draw intervals in 2.217 s (**56.84/s**). These are short activity samples. Ten loads of the original synthetic fixed-camera clip reached its first decoded frame in **144 ms p50 / 147 ms p95**.

```sh
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture full-pitch-channel --samples 10 --v3 --v4 --arena
```

## Regression and startup

Before polish, the verified V5 checkpoint passed 68 Pytest, 25 Vitest, typecheck, the production build and 32 production Playwright scenarios. The first polish pass surfaced a browser assertion tied to the old optimizer copy. The regression now verifies the live validation goal count in the new result card. A separate browser case covers release and restoration of the hidden WebGL scene.

- The fresh clone ran the README setup and startup commands. Python packages came from the verified local wheel cache and npm used its offline cache. `pip check` passed, and 172 npm packages were installed from the lockfile. The first browser rehearsal had no local match or Model Card files. Both dev and preview listened on the documented ports with a freshly started engine.
- The clean clone passed **68 Pytest** in 15.60 s, **25 Vitest**, TypeScript checking and the production build. The pre-existing Starlette test-client warning and the Vite advisory for the lazy 240 kB gzipped Three.js chunk remain.
- Chrome 157.0.8103.79 passed **all 33 Playwright scenarios** in both development (45.6 s) and production (42.5 s) with two workers and outbound connections blocked. Optional Metrica and Model Card artifacts were linked from local storage only after the synthetic-first rehearsal. Both runs included their browser checks. No third-party input was added to the release.
- The clean-production browser rehearsal took **1.52 s** from navigation through a returned paired comparison and **5.27 s** through optimization using scripted inputs at 1440 × 900. It took **16.87 s** for the complete automated path including Arena, receipt, reports, fallback and resize checks. These timings measure automation after startup. The 60-second README walkthrough is a reading and navigation guide. No external page requests or uncaught browser errors were observed.
- The synthetic rehearsal's new Arena round `ce6cefcf` reproduced from its download, as did the bundled recorded round. Chrome printed the coaching report and Arena receipt to one A4 page each. The README uses screenshots captured on the previous run of the same UI and lists the measured values shown in those screenshots.
- A production smoke check ran all four formations with distinct starting geometry and 22-player traces. The supporting local-data walkthrough checked 77 source frames and both recorded events, three-style robust validation, the held-out Model Card and an edited evidence-linked drill. The drill and coaching reports each printed to one A4 page.

## Submission access and provenance

The GitHub repository is private. Reviewer access and event-specific rules remain unverified. Repository access is required to read the submission or clone the app from GitHub.

The workspace's local Metrica inputs and evaluation artifacts were used only for the optional regression pass. The README captures use project-generated geometry and the synthetic fixture. The four screenshots total 305,234 bytes. A scan of 180 tracked files found no credential-pattern matches, restricted-input names or files larger than 1 MiB. No standalone code license is present. The submission walkthrough uses the screenshot sequence. [Credits and source terms](V3_DATA_SOURCES.md) · [Local evaluation protocol](V4_SOURCES.md)

## December 11 visual redesign

The [current Sandbox capture](images/sandbox-workspace.webp) shows the production interface at 1440 × 900. The Sandbox, Challenge Arena, player inspector, analysis desks and reports share a charcoal palette, lime primary controls and locally bundled Inter and Barlow Condensed. The numbered kit illustration follows the selected player. Both pitch renderers use the same team colors and snapshot coordinates. The heatmaps blend adjacent cells for display and the paired comparison plots the returned interval around zero.

| Check | Measured outcome |
|---|---|
| Regression | 68 backend tests and 25 frontend tests passed. TypeScript and production build passed. Chrome passed all 33 end-to-end cases on the development server in 49.4 s and on the production preview in 45.8 s, including the optional local tracking and evaluation cases. |
| Reference comparison | B4 at (86, 26) m, seed 1107, 256 trials, 10 s. Original 110 goals, edited 108, change −0.8 pp, paired 95% interval −3.3 to +1.7 pp. Independent validation returned 124 goals for each candidate and retained the current setup. |
| Screens and print | Inspected the editor, stadium, heatmap, comparison, report and Arena reveal in Chrome. The Sandbox fit widths of 320, 390, 768, 1024 and 1440 CSS pixels without horizontal page overflow. The recorded Arena reveal fit 320, 390, 820 and 1440 pixels. Coaching, drill and Arena receipt PDFs each occupied one A4 page. |
| Replay sample | At half-speed in local production Chrome, 119 SVG position updates in 2.002 s and 118 animation frames containing WebGL draws in 2.001 s. This short desktop sample does not establish performance on other GPUs. |
| Offline rehearsal | With external requests blocked, the production rehearsal loaded the fixtures, stadium art, fonts and 3D renderer, compared, optimized and opened the recorded Arena receipt. No external requests or uncaught page errors were observed. |

The stadium stands, seats, floodlights, turf grain, kit drawing and monogram are original project assets. The [stadium masthead](../frontend/public/art/stadium-night.webp) was produced with the built-in image generator. Font redistribution notices accompany the [bundled fonts](../frontend/public/fonts/).

<details>
<summary>Stadium artwork prompt</summary>

Create one ultrawide panoramic editorial photograph, original generic professional football stadium at night. View from a high corner inside the upper bowl with the stadium's illuminated roof truss sweeping diagonally from the upper right to the vanishing point at centre, several banks of brilliant lime-white floodlights with fine rain and slight mist, dense detailed dark tiered stands and vivid green rectangular cut-grass pitch below. Athletic premium magazine double page photo, deep ink-black shadows, desaturated olive green and subtle cool silver highlights, believable optical texture, high contrast, no text, logos, scoreboards or identifying marks. Composition for a 5:1 shallow masthead cropped through its centre: concentrate the bright roof, pitch and atmospheric detail on the RIGHT two thirds. Left third is shadowed roof and stands. Landscape wide composition.

</details>

## Repository submission gate

The submitted application code is at `d13c8b4`. Verification used a separate Git checkout on the M2 MacBook Air, Python 3.13.0, Node 22.16.0 and installed Chrome. The checkout had a new virtual environment and its own npm install. pip installed the pinned requirements, `pip check` passed and `npm ci` installed 172 packages. The README startup commands served the frontend, production preview and FastAPI engine from that checkout on the documented ports.

| Check | Observed result |
|---|---|
| Engine, UI and build | 68 Pytest passes in 16.37 s, 25 Vitest passes, TypeScript and production build passed. The existing Starlette test-client deprecation and Vite lazy WebGL chunk-size advisory remain. |
| Bundled checkout | 30 development Playwright cases passed in 52.8 s. The three cases requiring local evaluation or observed tracking were skipped as designed. The recorded-data tools also have synthetic and empty-state coverage. |
| Optional local inputs | Linked the ignored local input directory only after the bundled run. All 33 production Playwright cases passed in 46.4 s, including the three optional cases. |
| Film and independent verification | Captured real production browser interactions with external requests blocked. No uncaught browser errors. The filmed comparison returned 110 and 108 goals. Both validation entries returned 124 goals. Live Arena round `287ac583` returned an inconclusive verdict. The CLI reproduced its commitment and evaluation from the [recorded receipt](media/arena-receipt.json). |
| First-time reviewer | The README opens with the football question, links to a silent captioned MP4, gives the precise position edit and interprets the interval. A reader can inspect the actual comparison and Arena screenshots before choosing whether to install. The GitHub repository is private and requires reviewer read access. |

The current README benchmark used one warmup and five measured 11v11 samples on the fresh checkout. Run it through the production proxy with the following command.

```sh
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture full-pitch-channel --samples 5 --arena
```

Review checks covered Markdown targets and heading anchors throughout the repository, remote source links, authenticated clone access and local startup URLs. The submission history and tracked files were checked for credential patterns and restricted media or tracking paths. Only synthetic fixtures appear in the submitted screenshots, video and receipt. Chrome also fit the comparison, report and larger tool panels at phone widths. The film was decoded end to end and its captioned scenes inspected.
