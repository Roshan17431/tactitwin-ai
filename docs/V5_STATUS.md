# V5 final release status

The [submission verification record](SUBMISSION.md) documents the current polish branch, fresh-checkout run and measured 11v11 evidence.

## Current 11v11-only release

The Arena and Sandbox both load Defensive Channel with 11 players per team. The public simulation and optimization endpoints reject incomplete lineups. Incomplete tracking clips remain available for source preview. Video Desk annotations must cover every player on both teams before they can enter the Sandbox. The 11v11 video sample and the recorded Arena backup were regenerated. Previous Arena JSON receipts remain reproducible with their original fixture and are outside the playable catalog.

The new recorded backup is round `bf617d23`. It came from an actual full three-style evaluation with 256 trials per style and an inconclusive verdict. The offline verifier reproduced its results. The current synthetic video is generated with `swift frontend/tools/generate-fixed-camera.swift OUTPUT.mp4 data/scenarios/full-pitch-channel.json` and has SHA-256 `47fe551e42dede5cd34335c6ef810b14bae8295d303beace36ecd3302230e313`.

- 68 Pytest tests, 25 Vitest tests, TypeScript checking and the production build passed. The backend regression checks the catalog and rejects a retired lineup across all six play endpoints. Both the original and current recorded Arena receipts reproduced.
- Offline Chrome Playwright passed all 32 scenarios in development (48.0 s) and all 32 in production (40.1 s). The tests covered 11 players per side in the Arena lock, a 22-player replay, receipt export, 22 reviewed Video Desk footpoints, and a partial tracking clip that remained in preview. The local Metrica and Model Card paths were enabled.
- On the M2 MacBook Air with 8 GB RAM, ten fresh 11v11 Arena rounds after one warmup took **4.84 s median** and **5.31 s p95** from attack-bank lock to reveal, excluding human editing time. Simulator submission took 3.05 s median and 3.28 s p95. Evaluation took 1.80 s median and 2.17 s p95. Each round used 256 trials for each of three styles. The ten rounds returned three ties and seven inconclusive verdicts.

## Original V5 checkpoint and verification

The following entries record the original V5 checkpoint at `153451c`, including its small-sided Arena, archived receipt and performance numbers.

Phase 23 is developed on `v5-final`, directly based on the verified `v4-upgrade` commit `b1a89c0a2bace0a9602b135d3f46852e55b86327`. The original engine, scenario editor, replay, local V4 data and branches are preserved.

| Gate | Status | Evidence |
|---|---|---|
| V4 verification / branch | Passed | Clean V4 checkpoint. 57 Pytest, 23 Vitest, typecheck and 29 production Chrome scenarios passed again with external connections blocked. |
| Phase 23 A — protocol | Passed | Frozen typed rules, SHA-256 commit/reveal, geometry and authorization tests, separate banks, bounded worker, idempotence and cancellation. |
| Phase 23 B — submissions and evaluation | Passed backend verification | V4 Robust Design uses only the design bank. Common held-out trials, three paired contrasts, conservative verdict, exact counts and replay. 67 Pytest checks passed. |
| Phase 23 C — Arena reveal and receipt | Passed | Dedicated Arena route, gated controls, matched replay, JSON reproduction command, one-page A4 receipt and labelled recorded backup. Full browser regression passed in both modes. |
| Phase 23 D — verification and rehearsal | Passed | Clean-source offline checks, a 114.0 s fresh rehearsal, three reproducible fixed-bank runs and ten-request benchmarks on the M2. |
| Feature freeze | Complete | Application commit `9b0d826` on `v5-final`. This final documentation records the measured checks and release scope. |

## Protocol

The selected pool is either Standard + Direct or Standard + Direct + Controlled possession. Styles are known before lock. Independent exact test draws are hidden until both submissions are fixed and evaluation completes. Each style uses 256 paired trials over 10 s for the three entries. Common random streams are indexed by trial, simulation tick and channel. A diverging decision can consume the same draw in a different event context.

The same position-only limits apply to both entries. Up to two outfield defenders may move, at most 3 m each, within the pitch and with at least 0.85 m of player separation. The human can inspect starting geometry. The simulator screens V4's feasible shortlist at 40 trials per style and checks the leading move on 128 trials per style on separate design draws. It submits unchanged if the V4 design check has no supported improvement. The human placement cannot influence that search.

The point-estimate ranking uses worst-case goal fraction, equally weighted mean fraction, then total displacement. A winner needs at least a one-percentage-point reduction in worst-case goal risk versus both rivals using the family-adjusted intervals. There are three prespecified contrasts, led by human versus simulator. The aggregate uses 4,000 paired resamples and a Bonferroni correction. Per-style intervals are exploratory. A result can remain tied or inconclusive.

The lock hashes the versioned manifest and a reveal object containing a 256-bit salt and one distinct test seed per style. It is an integrity check for a local round. The browser recomputes it upon reveal. The JSON receipt also records positions, source digest, exact counts and outcomes. `backend/arena_receipt.py` verifies it and deterministically recomputes the evaluation against the original synthetic fixture.

## Fixed-bank rehearsal

These deliberate QA cases are separate from the fresh bank used by the public Arena. Each was run through the production service and independently reproduced from its receipt. Trial 1 was retrieved for every style.

| Fixed bank | Design root | Test seeds in order | Worst risk B / H / M | Verdict | Machine / evaluation worker |
|---|---:|---|---|---|---:|
| One human move · `ce647c23` | 145 | 10101 / 20202 / 30303 | 36.72% / 35.16% / 36.72% | Inconclusive | 1,833 / 721 ms |
| Unchanged human · `f3594cde` | 4100 | 4101 / 4102 / 4103 | 36.33% / 36.33% / 36.33% | Tie | 1,766 / 366 ms |
| Two human moves · `855fc34d` | 5000 | 5001 / 5002 / 5003 | 30.86% / 30.08% / 30.86% | Inconclusive | 1,723 / 776 ms |

The first case is the bundled, explicitly labelled **Recorded result · previous round**. That backup contains only synthetic data and disclosed draws. It opens without executing a live challenge.

## Full regression

- Backend passed **67 Pytest** checks. The test client emitted a pre-existing Starlette/httpx deprecation warning.
- Frontend passed **25 Vitest** checks, TypeScript type checking and production build. The build still reports Vite's size advisory for the lazy Three.js chunk.
- Installed Chrome `157.0.8103.79` passed **32 Playwright scenarios in development and 32 in production** with two workers and outbound connections blocked. This exercised 5v5 and 11v11, formation editing, tracking import, synchronized replays, threat analytics, ordinary and robust optimization, the tactical coach, coaching and drill reports, and the local Metrica and Model Card paths. Arena cases covered keyboard editing, failed geometry, a tablet viewport, cancelled work and retry, SVG fallback without WebGL, receipt integrity and the recorded backup. Switching to the Arena and back preserved the Sandbox draft.
- A separate production Playwright smoke check ran actual 11v11 simulations for all four formations. `4-3-3`, `4-4-2`, `3-5-2` and `4-2-3-1` sent distinct defensive geometry and returned 22-player traces.
- A clean Git archive installed the pinned Python packages from local wheels and 172 frontend packages using `npm ci --offline`. `pip check`, 67 Pytest checks, 25 Vitest checks, typecheck and production build passed. The bundled receipt reproduced without local match files. No dependency locks changed in V5.

```sh
(cd backend && ../.venv/bin/python -m pytest -q)
(cd frontend && npm test && npm run typecheck && npm run build)
(cd frontend && TACTITWIN_VERIFY_METRICA=1 TACTITWIN_VERIFY_EVAL=1 npm run test:e2e -- --workers=2)
(cd frontend && TACTITWIN_VERIFY_METRICA=1 TACTITWIN_VERIFY_EVAL=1 npm run test:e2e:preview -- --workers=2)
```

## Fresh offline judge rehearsal

Playwright Chrome ran the production preview at 1280 × 800 with outbound network access denied. Round `738b9b18` used a newly generated bank. The script dragged B4 to `(41.4, 14.0)` m, displayed 570 threat cells, verified that the receipt remained closed before evaluation, compared all three setups, switched 2D/3D at the same replay time, displayed the matching Training Studio drill and opened the V4 11v11 fallback. The run took **114.0 s** with zero uncaught browser errors and zero external page requests. The downloaded 18,074-byte JSON reproduced all evaluation results offline. The printed receipt rendered legibly on one A4 page.

| Style | Revealed seed | Unchanged | Human | Simulator |
|---|---:|---:|---:|---:|
| Standard | 762429618 | 93/256 | 91/256 | 93/256 |
| Direct | 1880817295 | 64/256 | 62/256 | 64/256 |
| Controlled possession | 251597027 | 85/256 | 78/256 | 85/256 |
| Worst risk | | 36.33% | 35.55% | 36.33% |
| Mean risk | | 31.51% | 30.08% | 31.51% |

The simulator submitted the unchanged setup. The primary human-versus-simulator worst-risk difference was −0.78 percentage points with a family-adjusted interval from −5.08 to +2.34 points. **Inconclusive** was the computed verdict. The design and evaluation workers took 1,905 and 765 ms. [Judge walkthrough](V5_JUDGE_DEMO.md)

## M2 MacBook Air benchmarks

Mac14,2, Apple M2, 8 GB RAM, macOS 27.0, Python 3.13.0 and Node 22.16.0. The offline production preview ran one warmup and ten measured requests for each operation. The common settings were 256 simulation or validation trials and a 10 s horizon. Arena timings use ten fresh banks with three styles and B4 placed at `(41.4, 14.0)` m. Loopback HTTP and 60 ms polling are included in the end-to-end measurements. The total runs from creating the bank through the decoded result, excluding the user's decision time.

| Arena operation | p50 | p95 |
|---|---:|---:|
| Human submission | 1.23 ms | 1.36 ms |
| Simulator submission | 1,874 ms | 1,977 ms |
| Common evaluation | 803 ms | 841 ms |
| End to end | 2,663 ms | **2,818 ms** |

Worker-only p50/p95 were 1,828/1,940 ms for simulator design and 770/791 ms for evaluation. The last reveal response was 13,334 bytes before compression. Six measured rounds tied and four were inconclusive. The 5v5 process reached 125.3 MiB sampled backend RSS during this sequence. The total met the Arena's 10 s target.

| Sandbox operation | Mode | p50 | p95 | Response bytes |
|---|---|---:|---:|---:|
| Simulate | 5v5 | 134 ms | 135 ms | 52,882 |
| Compare | 5v5 | 268 ms | 269 ms | 105,899 |
| Ordinary optimize | 5v5 | 1,992 ms | 2,031 ms | 157,042 |
| Simulate | 11v11 | 286 ms | 287 ms | 73,254 |
| Compare | 11v11 | 607 ms | 610 ms | 146,665 |
| Ordinary optimize | 11v11 | 3,482 ms | 3,539 ms | 234,182 |
| Two strategy variants | 11v11 | 935 ms | 941 ms | 220,354 |
| Attack paths | 11v11 | 696 ms | 714 ms | 672,337 |
| Coach strategy analysis | 11v11 | 645 ms | 654 ms | 146,822 |
| Spatial analysis | 11v11 | 2.31 ms | 2.38 ms | 13,646 |
| Cached threat snapshot | 11v11 | 1.37 ms | 1.52 ms | 25,796 |
| Three-style robust search | 11v11 | 4,026 ms | 4,464 ms | 6,994 |

The 11v11 robust benchmark screened 15 of 225 legal options at 40 trials per style, then validated at 256. It used separate seeds 1108–1117, with a worker p50/p95 of 3,989/4,442 ms. Sampled backend RSS reached 147.6 MiB after the Arena sequence on the same process, with a 0.5 s sampling interval for both sequences. RSS covers the backend process.

```sh
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture defensive-gap --samples 10 --arena
.venv/bin/python backend/benchmark.py --url http://127.0.0.1:4173 --fixture full-pitch-channel --samples 10 --v3 --v4
```

## Scope, provenance and known limits

- The Arena uses the bundled synthetic 5v5 Defensive Gap scenario and two or three known policies. 11v11 formations and local observed snapshots remain in the Tactical Sandbox. The estimated outcomes come from the uncalibrated engine. Representative replay always uses trial 1 and illustrates one possible path.
- The split view shows two entries in 2D. The 3D renderer focuses on one entry at a time with the same clock. Selecting the third entry replaces one side. The backup receipt has scores and disclosed evidence but no stored replay frames.
- The local service keeps up to 12 in-memory rounds and runs a single Arena operation at a time. A downloaded receipt survives a restart or an expired round. Commitment verification audits the locked inputs and the reveal on a trusted local machine. The protocol does not authenticate a local operator.
- The bundled receipt and geometry are synthetic project assets. The synthetic scenario digest for this release is `0aa545c6e193e10a67719e5f41fcd1cf088a41a8bb67366bea2915e9aa691dde`. Local Metrica tracking, the Model Card inputs, private QA exports and footage are excluded from Git and from Arena exports. Existing attribution and the real-footage verification limit are documented in [V4 sources](V4_SOURCES.md) and [V4 status](V4_STATUS.md).

## Git delivery

`v5-final` descends from verified `v4-upgrade` at `b1a89c0`, with `9b0d826` as the application commit. The `v3-upgrade` ref stays at `9dafe5f`. `v2-upgrade`, `main` and local `origin/main` stay at `e5826ab`. The final release is local and feature work is frozen.
