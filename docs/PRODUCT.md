# Product contract and delivery

TactiTwin AI is a prototype for a grassroots football coach, player or analyst to explore defensive positioning before the next phase of play. A judge can load a fixture, edit a defender, run paired trials, search for a better defensive position and replay the outcomes.

## Core workflow

1. Open **Defensive Channel · 11v11** or load a complete 11v11 tracking snapshot.
2. Reposition an individual player or the ball in the SVG editor. Inspect coordinates and adjust the seed, trial count, time horizon or opponent policy.
3. Run one setup or compare the original fixture and edited setup under matched draws.
4. Optimize defender starting positions, inspect the ranking and review the fresh-seed result.
5. Replay Original, Edited, and Optimized with a shared timeline. Split view shows two synchronized 2D pitches. The 3D view shows a selected track with isometric, broadcast and overhead cameras.
6. Reset the fixture or save and restore edits from the current browser.

## Original V1 delivery scope

| Priority | Functionality |
|---|---|
| P0 | SVG editor, player and ball editing, seeded Monte Carlo, pass and shot events, defending and goalkeeper approximation, comparison, constrained optimizer, 2D and 3D replay, WebGL fallback |
| P1 | Ghost paths, recommended starting positions, pitch control, pass risk, three opponent policies, two extra fixtures, metric-derived explanation, local JSON persistence, judge mode |
| Deferred P2 | First-person view, observed tracking import, xT and drill generation |

The default match is synthetic. Model probabilities, lane scores and shot-quality proxies are uncalibrated. Representative replays illustrate individual sampled outcomes.

## V2 branch delivery

The full-pitch 11v11 fixture added four formations, spatial overlays for paused replay frames, bounded two-defender search, an evidence-linked coach, tracking clip import and a printable report. See [V2 demo](V2_DEMO.md) and [V2 verification](V2_STATUS.md).

## V4 branch delivery

The local coach workflow added a manual Video Desk, multi-policy robust defender search, descriptive threat and compactness metrics, an observed-trajectory Model Card, and printable Training Studio diagrams. Recorded tracking and simulated continuations remain separate. [V4 walkthrough](V4_DEMO.md)

## Current release

The Challenge Arena and Tactical Sandbox both require 11 players per team with one goalkeeper each. Incomplete clips can be reviewed as source tracking. [Current judge demo](V5_JUDGE_DEMO.md)
