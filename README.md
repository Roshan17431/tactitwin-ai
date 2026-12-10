# TactiTwin AI

**Test a defensive change against the same attack before you commit to it.**

TactiTwin is an offline **11v11 football tactics simulator**. Move a defender, compare the original and edited setups across matched trials, and inspect the numbers and replay behind the result.

[Quick start](#quick-start) · [60-second walkthrough](#try-it-in-60-seconds) · [Architecture](#how-it-works) · [Verification](#verification-and-performance)

![Tactical Sandbox showing a full 11v11 pitch with the edited defender selected, the threat overlay and simulation controls](docs/images/sandbox-edit.webp)

*Defensive Channel is the bundled synthetic scenario. The threat overlay describes field geometry and passing access on a 0–1 scale.*

## Try it in 60 seconds

1. **Edit a defender.** In the Tactical Sandbox, select **4 · S. Morgan** and drag the marker. To reproduce the comparison below, set **X = 86 m** and **Y = 26 m** in Selection. Press Enter after each value.
2. **Compare setups.** Keep seed **1107**, **256 trials**, a **10 s** horizon, **Balanced** defence and **Standard attack**. Select **Compare setups** and open **Inspect the paired evidence**. Read the actual goal counts, change in percentage points and paired 95% interval.
3. **Replay and optimize.** Use **Side by side** to inspect one matched trial. **Optimize defence** searches feasible moves and checks the leader on a fresh bank. A candidate can be rejected and the current setup kept.

![Original and edited 11v11 replays side by side with the goal counts and paired uncertainty below](docs/images/sandbox-comparison.webp)

**Verified example.** The original conceded 110/256 and the edited setup conceded 108/256. The change was −0.8 percentage points, with a paired 95% interval from −3.3 to +1.7 points. The result was inconclusive. Independent optimization also kept the tested setup. [See the optimizer evidence](docs/images/sandbox-optimization.webp)

### Challenge Arena

Choose **Challenge Arena** in the header, then **Lock attack bank**. Move up to two outfield defenders, at most 3 m each. Lock your entry and choose **Evaluate and reveal** when both submissions are ready. The original, human and simulator defences face the same 256 paired trials per style. The simulator searches a separate design bank. The results show the computed verdict and expose the locked draws for audit.

![Live Arena reveal with unchanged, human and simulator goal rates, a paired interval and the three-style policy scorecard](docs/images/arena-reveal.webp)

*Actual synthetic 11v11 round. Use the scorecard to see how each defence performed across the same styles. Live rounds use fresh draws.*

[Two-minute judge walkthrough](docs/V5_JUDGE_DEMO.md) · [Independent receipt reproduction](#reproduce-an-arena-receipt)

## Quick start

Use **Python 3.13** and **Node.js 22**. The tested setup uses macOS on Apple silicon and Google Chrome for browser checks. Clone with a GitHub account that has repository access. Dependencies download once. The app then runs on loopback without accounts or API keys.

```sh
git clone https://github.com/Roshan17431/tactitwin-ai.git
cd tactitwin-ai
python3.13 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
```

Run each of these commands in its own terminal from the repository root.

| Process | Command |
|---|---|
| Engine | `cd backend && ../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000` |
| Browser app | `npm --prefix frontend run dev` |

Open [Tactical Sandbox on your machine](http://127.0.0.1:5173/). For a production preview, stop the frontend and run `npm --prefix frontend run build && npm --prefix frontend run preview`, then open [the local preview](http://127.0.0.1:4173/).

If the app reports a connection error, check [local engine health](http://127.0.0.1:8000/api/health) and the backend terminal, then use **Retry connection**. If WebGL is unavailable, use **2D**. The committed synthetic scenario and tracking sample work from a fresh checkout.

## How it works

```mermaid
flowchart LR
    F[Bundled 11v11 fixture or reviewed tracking frame] --> UI[React tactical editor]
    UI --> API[FastAPI on loopback]
    API --> SIM[NumPy simulator]
    SIM --> PAIR[Matched trial counts and paired interval]
    SIM --> TRACE[Trial snapshots]
    API --> SEARCH[Constrained search]
    SEARCH -->|Candidate on an independent bank| SIM
    PAIR --> UI
    TRACE --> VIEW[SVG and Three.js replay on one clock]
```

The simulator advances in **0.1 s steps**. Player movement, passing and shots use local rules and seeded variation. Matched draws let a coach compare two setups under the same modeled randomness. The optimizer searches legal position changes and independently checks its leader. In the Arena, a SHA-256 commitment seals the fixture manifest and test draws until reveal.

| Existing tool | What you can inspect |
|---|---|
| Tactical Sandbox | Four 11v11 formations, player profiles, pitch control, pass risk, gaps and threat. |
| Strategy and robust defence | Matched policy alternatives, constrained position search and replays grouped by sampled outcomes. |
| Coaching and practice | Evidence-linked answers, editable Training Studio diagrams and printable reports. |
| Tracking and Video Desk | Local CSV/JSON source playback, manual video calibration and review of all 22 players before simulating a continuation. |
| Model card | Optional local trajectory errors against constant-position and constant-velocity baselines on a separate recorded match. |

[Architecture and API](docs/ARCHITECTURE.md) · [Tracking schema](docs/TRACKING.md) · [Local data and evaluation protocol](docs/V4_SOURCES.md)

### Reproduce an Arena receipt

After reveal, select **Download JSON receipt** and run this from the repository root.

```sh
.venv/bin/python backend/arena_receipt.py /path/to/downloaded-receipt.json
```

The same command can verify the committed synthetic backup at `frontend/public/arena-previous.json`.

## Verification and performance

On an Apple M2 MacBook Air with 8 GB RAM, ten warmed 11v11 runs measured **0.29 s p95** for one simulation and **0.69 s p95** for a paired comparison. Ten fresh three-style Arena rounds measured **5.32 s p95** from bank creation to reveal, excluding human editing time. All used 256 trials and a 10 s horizon. [Test, benchmark and rehearsal details](docs/SUBMISSION.md)

The clean-checkout release gate passed **68 backend tests, 25 frontend tests and 33 Playwright scenarios in each of development and production** with outbound requests blocked after installation. The core demo ran with only the committed synthetic assets.

```sh
(cd backend && ../.venv/bin/python -m pytest -q)
(cd frontend && npm test && npm run typecheck && npm run build)
(cd frontend && npm run test:e2e)
(cd frontend && npm run test:e2e:preview)
```

### Limits and provenance

Goal rates are uncalibrated simulation estimates. The paired interval describes sampling variability inside the model. A replay shows one sampled outcome. The local trajectory evaluation covers development and holdout windows from two Metrica sample matches and measures position error. Video annotation is manual.

TactiTwin AI was developed by Roshan17431, as recorded in Git history. The repository contains no standalone code license. The pitch, synthetic sample and screenshots come from this project. Optional observed data comes from Metrica Sports under its source terms and stays local. The core demo ships with synthetic data. [Data attribution and permissions](docs/V3_DATA_SOURCES.md)
