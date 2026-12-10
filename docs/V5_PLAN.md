# TactiTwin V5 — Tactical Challenge Arena

This plan records the original Phase 23 scope. The current release requires 11v11 in both play modes. See [V5 status](V5_STATUS.md) for current verification.

## Headline: Can your tactic survive an attack you haven't seen?

The final release is not a new match replay, coaching dashboard, or larger optimizer. It turns the finished simulator into an interactive, auditable tactical challenge. A judge plays the coach; an attack bank acts as the opponent. The simulator submits its defense too. Compare unchanged, judge and machine defenses under identical, locked, unrevealed test conditions. Winning a challenge is not evidence of real football superiority.

## Why this matters
Coaches can overfit a plan to a familiar attack. A tactic which looks good against one opponent might be fragile against another. The Arena demonstrates how to test that question, rather than just watching a favorable replay. Judges can change the initial setup themselves; the system has to show real computed evidence, even when its recommendation loses.

## Scope
One Phase 23, four internal milestones:
- A: challenge protocol, locked configuration, integrity and reproducibility (60–90 min).
- B: human setup editor plus machine submission and common evaluation (90–120 min).
- C: evidence board, attack-policy reveal, synchronized replay and report (60–90 min).
- D: polish, verification, rehearsal and feature freeze (60–90 min).
Total 4.5–6.5 hours, assuming V4 stable. Estimates not promises. If short on time, default 5v5 challenge and two or three real engine policies first; 11v11 challenge optional only after profiling; use existing V3 replay if V4 video unavailable.

## Architecture
Existing FastAPI/NumPy authoritative engine, V4 robust optimizer, React/TypeScript, SVG/3D shared replay, state and report. No mandatory LLM, database, remote service, new ML model, camera or real-time multiplayer. Local ephemeral challenge session and versioned export; if existing persistence available use it. Keep secrets and unrevealed evidence backend-only until reveal; honest local protocol, not anti-cheat security. No reliance on inaccessible server or expensive GPU. Do not change prior default engine or remove existing screens.

## Fairness and scientific limits
Shared starting scenario, immutable configuration, identical constraints for human and machine, same evaluation trials across candidates, held-out seeds separate from search. All submissions are frozen before evaluation/reveal. Explicitly distinguish unseen exact attack realizations from unseen policy families. If search knows all tested families, call it held-out attack draws, not unseen strategies. Optional stress test can hold a distinct implemented policy configuration out of machine search; describe domain shift, not proof of generalization. Do not call local AI omniscient or use real-world betting/winner claims. Simulation model remains uncalibrated unless V4 independently verified otherwise.
