# TactiTwin AI

TactiTwin AI is a local 11v11 football tactics simulator. In the Challenge Arena, test your defence against the unchanged setup and the simulator on one locked attack bank. In the Tactical Sandbox, edit full-pitch setups, inspect spatial analytics, optimize moves and replay the results.

## Launch on a Mac

Use Python 3.13 and Node 22. Install the pinned dependencies once from the project directory.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
(cd frontend && npm ci)
```

Start the engine in one terminal.

```sh
cd backend
../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Start the UI in another terminal.

```sh
cd frontend
npm run dev
```

Open [TactiTwin AI](http://127.0.0.1:5173). Both processes use loopback and run offline after installation. For the built app, run `npm run build && npm run preview` in the frontend directory and open [the production preview](http://127.0.0.1:4173).

## Try the demo

1. Open **Defensive Channel · 11v11** and run a simulation to see the baseline replay.
2. Select defender **4 · S. Morgan** and drag the marker, nudge it with the arrow keys, or enter coordinates in the Selection panel. The ball can be moved the same way.
3. Choose **Compare setups** to evaluate the original and edited positions on the same seed bank.
4. Choose **Optimize defence** to search nearby defender positions. The optimizer keeps the current setup when the top candidate misses its independent validation threshold.
5. Choose a replay setup, nudge the timeline, or use **Side by side** to watch two tracks in 2D. Switch to **3D** for an orbitable replay with three camera presets. **Reset setup** restores the fixture.

[Current judge walkthrough](docs/V5_JUDGE_DEMO.md) · [Implementation and measured verification](docs/V5_STATUS.md) · [Model and API](docs/ARCHITECTURE.md)

## Run the checks

```sh
(cd backend && ../.venv/bin/python -m pytest -q)
(cd frontend && npm test && npm run typecheck && npm run build)
(cd frontend && npm run test:e2e)
(cd frontend && npm run test:e2e:preview)
```

Browser tests use installed Google Chrome. The test runner starts local servers when the respective ports are free.

The default match is synthetic. The optional observed Metrica clip is loaded from a local file. A tracking or video snapshot needs 11 players per team, including one goalkeeper per team, to start a simulation. Goal rates are Monte Carlo estimates from an uncalibrated model, and each simulated trace shows one possible outcome. Shot quality is a heuristic proxy.

## V2 upgrade

Choose **Judge mode → Load 11v11 demo** to restore the default setup. Inspect **Defensive gaps**, edit a defender, compare the two setups, and optimize one or two defenders. The coaching report opens a printable view of the paired results.

- [V2 demo walkthrough](docs/V2_DEMO.md)
- [Local tracking CSV and JSON format](docs/TRACKING.md)
- [V2 roadmap and verification](docs/V2_STATUS.md)

## V3 upgrade

The Strategy Lab runs matched alternatives from one setup. Player profiles support isolated sensitivity tests, and Attack paths organizes the sampled outcomes into synchronized representative pairs. **Ask the coach** is an offline question interface that links answers to simulator evidence. The match library accepts the local Metrica sample through its adapter or the included synthetic fallback.

- [Two-minute offline demo](docs/V3_DEMO.md)
- [Metrica source and adapter instructions](docs/V3_DATA_SOURCES.md)
- [V3 verification and benchmark record](docs/V3_STATUS.md)

## V4 upgrade

**Video Desk** turns manually calibrated player footpoints into a simulated starting snapshot. **Threat and space** compares setup or replay geometry, and **Robust defence** validates constrained moves against multiple implemented attack styles. **Model card** compares default trajectories with the two simple baselines on separate recorded match groups. **Training Studio** turns a supported observation into an editable, printable drill. Everything runs locally after dependencies are installed.

- [Two-minute V4 judge walkthrough](docs/V4_DEMO.md)
- [Local video, tracking and model evaluation inputs](docs/V4_SOURCES.md)
- [Phase results, benchmarks and known limitations](docs/V4_STATUS.md)

## V5 final release

Open [Challenge Arena](http://127.0.0.1:4173/#arena) in the production preview to choose and lock a pool of attacks for the 11v11 match. Place up to two defenders, let the simulator submit its own defence, then evaluate all three entries on the same hidden test draws. Compare the policy counts and worst risk, replay trial 1 under the shared clock, and print or download the evidence receipt. Return to the main editor through **Tactical Sandbox**.

From the project directory, verify and reproduce a downloaded JSON receipt offline.

```sh
.venv/bin/python backend/arena_receipt.py /path/to/tactitwin-arena-receipt.json
```

- [Two-minute V5 judge walkthrough](docs/V5_JUDGE_DEMO.md)
- [Verification, benchmarks and limitations](docs/V5_STATUS.md)
- [Phase 23 release criteria](docs/V5_ACCEPTANCE.md)
