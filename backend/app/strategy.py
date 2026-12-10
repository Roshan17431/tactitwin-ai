import numpy as np

from .comparison import describe, paired_delta
from .engine import rollouts
from .schemas import StrategyIndicators, StrategyLab, StrategyResult


def indicators(scenario, batch):
    frame = batch.trace.frames[-1]
    defenders = {p.id for p in scenario.players if p.team == "B"}
    outfield = {p.id for p in scenario.players if p.id in defenders and p.role != "Keeper"}
    positions = np.array([[p.x, p.y] for p in frame.players if p.id in outfield])
    spread = None
    if len(positions):
        spread = float(np.linalg.norm(positions - positions.mean(axis=0), axis=1).mean())
    pressure = min(np.hypot(p.x - frame.ball.x, p.y - frame.ball.y) for p in frame.players if p.id in defenders)
    shot_times = batch.first_shot[np.isfinite(batch.first_shot)]
    return StrategyIndicators(
        firstShotSeconds=float(shot_times.mean()) if shot_times.size else None,
        finalDefensiveSpread=spread, finalBallPressureDistance=pressure, frameTime=frame.t,
    )


def strategy_lab(request):
    setup = request.scenario
    settings = request.model_dump(include={"seed", "trials", "horizon"})
    baseline = rollouts(setup, trace=True, **settings)
    variants = []
    for choice in request.variants:
        variant = setup.model_copy(update=choice.model_dump())
        same = variant == setup
        batch = baseline if same else rollouts(variant, trace=True, **settings)
        variants.append(StrategyResult(
            strategy=choice, simulation=describe(variant, settings, batch),
            delta=paired_delta(baseline, batch, identical=same), indicators=indicators(variant, batch),
        ))
    return StrategyLab(original=describe(setup, settings, baseline),
                       originalIndicators=indicators(setup, baseline), variants=variants)
