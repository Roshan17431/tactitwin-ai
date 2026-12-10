# Architecture

The React and TypeScript frontend uses a Zustand store, an SVG pitch editor, and a lazy-loaded Three.js scene built with React Three Fiber and Drei. FastAPI runs a NumPy engine against synthetic JSON fixtures in `data/scenarios/`. Vite proxies API requests to the loopback backend. Geometry, icons and fonts are available locally.

## Coordinates and time

Pitch positions use meters from the top-left in the SVG. X spans 0 to pitch length and Y spans 0 to pitch width. Team A attacks toward the goal set by the fixture's direction. The engine mirrors negative-X attacks into one canonical coordinate system and transforms output back. Three.js maps X and Y to world X and Z. Time is in seconds with a 0.1 s fixed timestep and a shortened final step for fractional horizons.

## Endpoints

| Method and route | Request | Response |
|---|---|---|
| GET `/api/health` | — | Engine status and model version |
| GET `/api/scenarios` | — | Validated fixtures with normalized defaults |
| POST `/api/simulate` | `scenario`, `seed`, `trials`, `horizon` | Counts, rates, model metadata and a representative event trace |
| POST `/api/compare` | `original`, `edited` and run settings | Both simulations and paired goal and turnover differences |
| POST `/api/optimize` | `scenario`, run settings, optional `original`, `allowedDefenders`, `maxDisplacement`, `searchTrials` | Ranked search candidates, fresh-bank comparison, recommendation and traces |
| POST `/api/analytics` | `scenario`, optional `frame` | Spatial control grid, lane risks, defensive gaps and shot look |
| POST `/api/tracking` | `format`, `content` | Validated source clip and normalized export document |
| GET `/api/tracking/sample` | — | Bundled synthetic source clip and normalized export document |

Schema version 1 uses string player IDs, an ordered lineup, a single nullable ball owner and a direction of 1 or −1. Pydantic validates bounds, unique IDs, initial speed, valid ownership and team membership. API run settings allow a 32-bit unsigned seed, 1–1,000 trials and a 2–12 s horizon. Comparisons require matching pitch, attack direction and ordered identities and capabilities. The browser applies its chosen opponent policy to both setups.

## Simulation and uncertainty

The engine batches independent trials. Acceleration-limited players react to seeded delays and move toward tactical targets. A ball carrier weighs projected lane margins, space, pressure and progress before passing or shooting. A kick has an explicit speed and destination with seeded placement error. Swept player and ball contact detects interceptions, receptions and saves. Pressure can cause tackles, and goalkeeper movement approximates lateral goal coverage. A goal, turnover, or timeout ends the trial. Local steering nudges overlapping bodies apart. Pass and shot trajectories use the pitch plane.

Fixed-size random draw rows keep paired trials aligned when the setups branch. Trial one stays stable if the trial budget changes, and the replay is captured from that same engine run. Goal rates use Wilson 95% intervals. Paired deltas use paired standard errors for populated discordant counts and conservative bounds from adjusted Wilson intervals for sparse counts. These intervals quantify sampling variability. The model and the shot-quality proxy are uncalibrated.

## Constrained search and overlays

The optimizer includes the current setup and tries single outfield-defender moves at two radii and eight bearings. It enforces the displacement radius, pitch bounds and starting clearance. Defaults are 3 m and 96 trials per policy. Arrival-time geometry selects up to 12 moves for rollouts alongside the unchanged candidate. Ranking weighs the active opponent policy twice and a sensitivity policy once. The leader and starting setup are paired on a fresh seed derived from the input seed. A recommendation needs at least a one percentage point reduction in attack goals and a fresh paired interval entirely below zero. The optional fixture reference is also run on that validation bank.

Grid cells report a smooth estimate from the difference in fastest arrival times. Passing lanes use ball arrival versus defenders' arrival at five segment samples. Both reflect the current setup. The editor visualizes representative ghost paths and highlights any recommended starting positions.

## Integration

The original fixture and active draft are independent. Position, settings and policy edits clear stale results, and superseded requests are aborted in the browser. Save and load retain validated editable data in versioned local storage for each scenario. Trial results are recomputed. SVG and WebGL share the same interpolated snapshots, with one playback clock across individual tracks and split 2D. WebGL loads on demand and can fall back to SVG.

## Full-pitch setups

Defensive Channel is the default playable scenario. The scenario catalog exposes only full lineups. Simulation, comparison, strategy, path exploration and optimization APIs require 11 players per team with one goalkeeper each. Optional attack and defence formation fields select team-relative anchors for ten ordered outfield players. The two goalkeeper identities remain fixed across comparisons. Archived engine fixtures remain available to internal regressions and existing receipt verification.

Analytics response version 2 accepts an optional discrete replay `frame`. It includes sampled lane margins and potential contacts, connected weak areas near the defended goal, and an uncalibrated geometric shot look. The renderer pauses snapshot analysis while playback advances.

## Two-defender search

The `maxDefenders` option selects one or up to two outfield defenders. The pair beam combines shortlisted singles with distinct IDs and tests combined clearance. The screening cap is 13 one-move-or-unchanged candidates and 6 pairs. The default screening bank has 48 trials per policy for 11v11. The app reports the active budget, seed, ranked alternatives, adverse metrics, and fresh-bank result. The HTTP response includes optimizer duration in `Server-Timing`.

The local tracking reader normalizes declared coordinate origins, checks each source frame against its lineup, and estimates initial velocity from neighboring timestamps. A complete 11v11 frame can be copied into a simulation scenario with provenance. Source replay stays in the import panel. The coaching report prints its current paired API data and first-frame geometry using browser print styles.

## V3 lab and evidence

`POST /api/strategy` compares the current scenario with one or two explicit defence/attack policies using the same starting state and random bank. The standard comparison still holds tactics constant when evaluating an edited position. Marking assignments pair distinct players in stable nearest-start order. Zonal coverage narrows around the centre and limits pursuit far from a defender's zone. Direct attack seeks forward runs and earlier shots, while controlled possession weights shorter, safer lanes.

Player profiles set acceleration, max speed, reaction time, pass placement skill and shot scatter. A profile-only comparison can hold every other input fixed. `POST /api/branches` classifies each trial by terminal outcome and pass/shot order, returns a paired transition matrix, and reconstructs at most three representative pairs from their original random streams. The model hashes normalized scenario, configuration and run settings for evidence references. Random draws are fixed by trial, tick and channel. Once the strategies diverge, paired trials may take different actions at the same tick.

The assistant matches a bounded set of question patterns to local analytics and comparison tools, or reads already available optimization, path and source evidence. Results are scoped to the current editor context and stale requests are discarded. No question can apply a tactic or execute a user-supplied tool.

## V4 video input

The Video Desk is a lazy frontend module. Browser media decoding never streams source files to FastAPI. The desk fits a projective ground-plane transform from manual corner anchors, requires a separate pitch-centre check for the selected timestamp, then submits a bounded single-frame canonical tracking document. `VideoLineage` records input digest and calibration quality and allows one reviewed frame without changing ordinary tracking clip bounds. The importer validates the declared partial or full lineup and forwards the existing immutable simulation setup and report pipeline.

`POST /api/robust` queues one bounded search against two or three implemented attacking styles while holding the defending policy, profiles and starting positions fixed for each comparison. The shortlist includes unchanged, up to ten singles and four pairs. Minimax screening breaks ties by equal-weight mean then displacement. Each style has independent screening and validation seeds and uses paired tick/channel draws within its own bank. The 4,000 bootstrap draws resample binary paired goal counts per independent style. Acceptance needs at least one point lower worst-case risk with a bootstrap upper bound below zero and no style with point-estimate harm greater than two points. Single-style intervals are exploratory. The bounded worker checks cancellation between rollout batches, keeps six local job records, and recomputes a selected validation replay on demand using the same seed. The existing optimizer uses its original objective.

### Spatial threat and pass progression

`POST /api/analytics` accepts `includeThreat`. The optional 30 × 19 grid uses `(0.70 exp(−distance/24 m) + 0.30 clip(goal angle/0.36 rad)) × control × access`. Access is the logistic of 3.2 times the minimum defender-minus-ball arrival margin in seconds along five lane samples. Control uses the V3 arrival-time grid. The response reports cell area, area with control ≥0.58, area with proxy ≥0.50, up to three four-neighbour score regions and a forward receiver lane. A 20-entry immutable snapshot cache bounds repeated work. The proxy is descriptive and has no scoring calibration.

Compactness uses the observed or model outfield centroid, RMS distance to that centroid, longitudinal depth and lateral width in metres. Known incomplete lineups are marked. The source view labels tracked versus simulated time. Missing ball positions suppress the threat scores and retain compactness and control. The representative engine trace stores actual kick launch coordinates, the intended kick endpoint and actual reception coordinates. Forward progression is at least 5 m along the attack axis. Covered attempted and completed passes have separate denominators. Metrica start/end coordinates come from supplied event rows; the app leaves observed completion unresolved.

### Offline model evaluation

`backend/evaluate.py` streams pinned Metrica CSVs, excludes partial or misaligned episodes and tests the unchanged engine against constant-position and constant-velocity forecasts. It enforces distinct match IDs and file digests across groups. Its velocity initialization uses preceding frames only. The held-out and development metrics include separate player and ball denominators, missingness, simulated coverage and deterministic seeds. The optional read-only `GET /api/model-card` exposes aggregate scores from the bounded ignored artifact. A fresh checkout without the artifact shows the missing-data state. [Sampling and reproduction protocol](V4_SOURCES.md)

### Training Studio

The Studio uses the current setup's threat lane and defensive gaps to select a locally defined central-cover, wide-recovery or coordinated-pressure template. General drills are explicitly labeled when evidence is missing or the coach selects an unmatched focus. The optional robust result appears with its original accepted/keep decision and uncertainty. Geometry edits are local to the drill, with keyboard and pointer controls. The printable document carries the edited markers and evidence IDs. Tactical or robust context changes invalidate the generated drill.

## Final Arena protocol

The dedicated `/#arena` route keeps the Tactical Sandbox draft and replay time mounted and uses a separate, ephemeral round. The hidden Sandbox releases WebGL and aborts pitch overlay requests. Source previews subscribe to their own frame rather than the simulation clock. `POST /api/arena/challenges` freezes a typed manifest for the synthetic 11v11 Defensive Channel fixture. The browser can submit position-only targets. The backend retains the evaluation bank and salt until a single bounded worker finishes all three entries. The Arena passes the V4 robust optimizer only the original scenario, eligible defenders, public design bank and horizon. The existing model code generates all outcomes and trial 1 traces.

The result uses matched draws, per-style counts, family-adjusted aggregate contrasts and an inconclusive path. Starting geometry comes from the existing tactical analytics. The paired 2D and focused 3D renderers use the shared replay interpolation with a route-local clock. A maximum of twelve rounds is retained per backend process. Cancellation preserves the frozen inputs and retry uses the same bank. Receipt checking is available in the browser for the commitment and in the offline CLI for the complete evaluation. [V5 verification and limitations](V5_STATUS.md)
