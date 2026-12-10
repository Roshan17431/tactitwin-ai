# TactiTwin AI · Football tactical intelligence

**Would moving one centre back actually help?** A replay shows what happened once. TactiTwin lets a coach move a defender, face the same simulated 11v11 attacks again and see how often the outcome changes. It runs on a laptop, with a synthetic fixture and one local simulation engine.

[**Watch the captioned demo · 76 seconds**](docs/media/tactitwin-demo.mp4) · [Install locally](#run-it-locally) · [Verification record](docs/SUBMISSION.md#repository-submission-gate)

[![Tactical Sandbox with a full 11v11 pitch, S. Morgan selected, the trial budget and the three simulation actions](docs/media/sandbox.webp)](docs/media/tactitwin-demo.mp4)

The video follows a real edit, paired comparison, independent optimization and live Challenge Arena reveal. Captions carry the full explanation. If GitHub offers a download on the video page, open the MP4 locally. The evidence below can also be read directly on this page.

## One defensive decision

In the bundled **Defensive Channel** scenario, centre back **4 · S. Morgan** starts at **(88, 23) m**. Move him two metres back along X and three metres across Y, to **(86, 26) m**. Everything else in the two starting setups is identical. Does the opponent score less often?

| Experiment | Original or current | Edit or search leader | Interpretation |
|---|---:|---:|---|
| Same 256 attacks · seed 1107 | 110 goals (43.0%) | 108 goals (42.2%) | Two goals avoided. Change **−0.8 percentage points**, paired 95% interval **−3.3 to +1.7**. The direction remains uncertain. |
| Fresh validation · seed 3177836818 | 124 goals (48.4%) | 124 goals (48.4%) | The search leader offered no measured improvement on the validation bank. The optimizer retained the tested setup. |

![Application comparison showing the computed verdict, the signed paired interval and how the trials ended](docs/media/comparison.webp)

**Reproduce it.** Open Tactical Sandbox, enter the two coordinates in Selection and press Enter after each. Keep Balanced defence, Standard attack, 256 trials and a 10-second horizon. Select **Compare setups**, then **Inspect the paired evidence**. Select **Optimize defence** for the second row. A fresh validation seed changes the set of attacks, so compare numbers *within* each row. [Open the coaching report capture](docs/media/coaching-report.webp)

## Read the pitch, then challenge the conclusion

| Inspect the starting shape | Follow one trial in 3D |
|---|---|
| ![Pitch-control heatmap and pass-risk overlay on the synthetic 11v11 setup](docs/media/pitch-control.webp) | ![Isometric stadium replay rendered from the simulator’s player and ball snapshots](docs/media/replay-3d.webp) |
| Control estimates which team could arrive first. Passing lanes compare defender arrival with ball travel time. | The 2D board and stadium share one clock. A representative trial explains a possible sequence. The outcome counts cover the entire bank. |

**Challenge Arena tests whether a defence holds up across attack styles.** Lock the bank before moving up to two outfield defenders, at most three metres each. The simulator designs its entry separately. After both entries lock, all three defences face identical held-out draws for each known style. The scorecard ranks worst-case goal risk, then mean risk and movement. A verdict can be inconclusive even when the point estimates give an ordering.

![Actual live Arena verdict, three defensive submissions and their policy scorecard](docs/media/arena-reveal.webp)

In the recorded round, each entry conceded **120/256** against its most difficult style. The paired comparison was inconclusive. Each new round draws a new bank. The [receipt from the film](docs/media/arena-receipt.json) discloses its seeds, salt, positions and evidence. Reproduce that exact round with this command.

```sh
.venv/bin/python backend/arena_receipt.py docs/media/arena-receipt.json
```

## Run it locally

Verified on Apple silicon with **Python 3.13**, **Node.js 22**, npm and **Google Chrome**. Use a GitHub account with repository read access. Install dependencies once from the repository root.

```sh
git clone https://github.com/Roshan17431/tactitwin-ai.git
cd tactitwin-ai
python3.13 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
```

| Terminal | Command from repository root |
|---|---|
| 1 · Local engine | `cd backend && ../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000` |
| 2 · Browser app | `npm --prefix frontend run dev` |

Open [Tactical Sandbox](http://127.0.0.1:5173/) or [Challenge Arena](http://127.0.0.1:5173/#arena). The core workflow uses loopback HTTP, bundled fonts, geometry and fixtures. For the production build, run `npm --prefix frontend run build && npm --prefix frontend run preview`, then open [the production preview](http://127.0.0.1:4173/). If the engine is unavailable, check [local health](http://127.0.0.1:8000/api/health) and select **Retry connection**. The 2D renderer supports machines without WebGL.

## Inside the experiment

```mermaid
flowchart LR
  A["Immutable fixture + edited copy"] --> B["FastAPI · validated settings"]
  B --> C["Seeded NumPy rollouts"]
  C --> D["Matched outcome counts and intervals"]
  C --> E["Trial snapshots"]
  E --> F["One clock · SVG and Three.js"]
  B --> G["Constrained defender search"]
  G --> H["Fresh-bank validation"]
  D --> I["Coaching evidence"]
  H --> I
```

| Design choice | Technical implementation |
|---|---|
| **Compare like with like** | Fixed-size random draws stay aligned by trial and time step as the two setups diverge. The engine advances every 0.1 s through movement, pressure, passes, interceptions and shots. The comparison counts which paired trials changed outcome. [Engine](backend/app/engine.py) · [Paired statistics](backend/app/comparison.py) |
| **Give the optimizer a second exam** | Screen feasible positions under displacement and spacing constraints, then compare the leader with the current shape on independent draws. An unchanged defence is a legitimate result. [Optimizer](backend/app/optimizer.py) · [Multi-policy search](backend/app/robust.py) |
| **Make the test auditable** | A SHA-256 commitment seals the Arena manifest and evaluation draws before either submission. A local verifier recomputes the commitment and the scored round from its receipt. [Protocol](backend/app/arena_protocol.py) · [Verifier](backend/arena_receipt.py) |
| **Connect decisions to what the coach sees** | React, TypeScript and Zustand keep the original separate from the draft. SVG and lazy-loaded Three.js render the authoritative trace. Reports carry seed, trial budget, evidence and starting shape. [Architecture and endpoints](docs/ARCHITECTURE.md) |

The same workspace includes formation and profile editing, attack-path grouping, policy comparisons, robust defence search, an evidence-linked local coach and printable practice drills. Tracking import and manual Video Desk calibration can turn a reviewed full lineup into a simulated continuation. The Model Card presents optional trajectory evaluation against constant-position and constant-velocity baselines. [Tracking format](docs/TRACKING.md) · [Evaluation protocol](docs/V4_SOURCES.md)

## Verification and limits

The fresh-checkout benchmark on an M2 MacBook Air with 8 GB RAM used one warmup and five measured local production runs at 256 trials and a 10-second horizon.

| Operation | Median | 95th percentile |
|---|---:|---:|
| Simulate one setup | 288 ms | 295 ms |
| Compare two setups | 607 ms | 609 ms |
| Two-defender optimization | 3.47 s | 3.81 s |
| Three-style Arena round, excluding editing time | 4.68 s | 5.19 s |

**68 backend tests and 25 frontend unit tests passed**, along with typechecking and the production build. The bundled checkout passed 30 Chrome cases. With optional local data available, all 33 production browser cases passed. [Fresh-checkout results and exact test conditions](docs/SUBMISSION.md#repository-submission-gate)

```sh
(cd backend && ../.venv/bin/python -m pytest -q)
(cd frontend && npm test && npm run typecheck && npm run build)
(cd frontend && npm run test:e2e && npm run test:e2e:preview)
```

**What these numbers mean.** Goal rates and shot-quality scores come from an uncalibrated short-horizon model with simplified movement, ground-plane ball travel and approximate goalkeeping. Intervals describe sampling variation inside that model. Position error measured on optional Metrica tracking is a separate question from real-world scoring accuracy. The Arena commitment supports reproducibility on a trusted local machine.

The submitted demo, screenshots and fixtures use synthetic players and original project assets. Third-party tracking, derived episodes and private footage stay outside Git. Font notices ship with the fonts. [Data provenance](docs/V3_DATA_SOURCES.md) · [Visual assets and verification](docs/SUBMISSION.md) · [Repository map](docs/README.md)
