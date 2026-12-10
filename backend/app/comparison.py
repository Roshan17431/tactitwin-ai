import numpy as np

from .engine import GOAL, BatchResult, model_info, rollouts, summarize
from .schemas import Comparison, PairedDelta, Scenario, Simulation
from .tactics import wilson


def check_pair(original: Scenario, edited: Scenario):
    def lineup(scenario):
        return [
            (player.model_dump(exclude={"x", "y", "vx", "vy", "role"}), player.role == "Keeper")
            for player in scenario.players
        ]

    if original.pitch != edited.pitch or original.direction != edited.direction or lineup(original) != lineup(edited):
        raise ValueError("Comparison requires the same pitch, attack direction and ordered lineup")


def paired_delta(original: BatchResult, edited: BatchResult, *, identical: bool = False):
    differences = (edited.outcomes == GOAL).astype(np.int8) - (original.outcomes == GOAL)
    n = len(differences)
    goal_change = float(differences.mean())
    fewer = int((differences == -1).sum())
    more = int((differences == 1).sum())
    if identical:
        interval = (0.0, 0.0)
    elif n < 32 or min(fewer, more) < 5:
        # Bonferroni-adjusted Wilson bounds for sparse paired events.
        fewer_low, fewer_high = wilson(fewer, n, z=2.2414027276)
        more_low, more_high = wilson(more, n, z=2.2414027276)
        interval = (more_low - fewer_high, more_high - fewer_low)
    else:
        radius = 1.95996398454 * differences.std(ddof=1) / np.sqrt(n)
        interval = (float(max(-1, goal_change - radius)), float(min(1, goal_change + radius)))
    turnover_change = summarize(edited).turnoverRate - summarize(original).turnoverRate
    return PairedDelta(
        goalRate=goal_change, interval=interval, turnoverRate=turnover_change,
        fewerGoals=fewer, moreGoals=more,
    )


def describe(scenario, settings, batch):
    return Simulation(metrics=summarize(batch), trace=batch.trace, model=model_info(scenario, **settings))


def compare(original, edited, *, seed, trials, horizon):
    check_pair(original, edited)
    settings = {"seed": seed, "trials": trials, "horizon": horizon}
    identical = original == edited
    before = rollouts(original, trace=True, **settings)
    after = before if identical else rollouts(edited, trace=True, **settings)
    return Comparison(
        original=describe(original, settings, before), edited=describe(edited, settings, after),
        delta=paired_delta(before, after, identical=identical),
    )
