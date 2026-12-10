"""Measure warmed loopback API requests with a reproducible Defensive Gap edit."""
import argparse
import json
from pathlib import Path
from time import perf_counter
from urllib.request import Request, urlopen

import numpy as np

FIXTURE = Path(__file__).resolve().parent.parent / "data" / "scenarios" / "defensive-gap.json"


def measure(base_url, endpoint, payload, samples):
    body = json.dumps(payload).encode()
    times = []
    response = None
    for index in range(samples + 1):
        request = Request(f"{base_url}/api/{endpoint}", data=body, headers={"Content-Type": "application/json"})
        started = perf_counter()
        with urlopen(request, timeout=25) as reply:
            response = json.load(reply)
        if index > 0:
            times.append(1000 * (perf_counter() - started))
    return response, dict(samples=samples, p50_ms=float(np.median(times)), p95_ms=float(np.percentile(times, 95)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="Local backend or frontend proxy")
    parser.add_argument("--samples", type=int, default=20)
    parser.add_argument("--trials", type=int, default=256)
    args = parser.parse_args()
    if args.samples < 1 or not 1 <= args.trials <= 1000:
        parser.error("Use a positive sample count and 1–1000 trials.")
    source = json.loads(FIXTURE.read_text())
    edited = json.loads(FIXTURE.read_text())
    for player in edited["players"]:
        if player["id"] == "B4":
            player.update(x=41.4, y=14)
    options = {"seed": source["seed"], "trials": args.trials, "horizon": 10}
    simulation, sim_times = measure(args.url, "simulate", {"scenario": source, **options}, args.samples)
    comparison, compare_times = measure(args.url, "compare", {"original": source, "edited": edited, **options}, args.samples)
    optimization, opt_times = measure(args.url, "optimize", {"original": source, "scenario": edited, **options}, args.samples)
    validation = optimization["validation"]
    print(json.dumps({
        "settings": options,
        "simulate": {**sim_times, "outcomes": simulation["metrics"]["outcomes"]},
        "compare": {**compare_times, "delta": comparison["delta"]},
        "optimize": {
            **opt_times,
            "accepted": optimization["accepted"],
            "generated": optimization["generatedCount"],
            "ranked": len(optimization["candidates"]),
            "trials_per_policy": optimization["searchTrials"],
            "policies": optimization["policies"],
            "validation_seed": validation["edited"]["model"]["seed"],
            "rates": {
                "original": optimization["reference"]["metrics"]["goalRate"],
                "edited": validation["original"]["metrics"]["goalRate"],
                "optimized": validation["edited"]["metrics"]["goalRate"],
            },
            "delta": validation["delta"],
            "moves": optimization["moves"],
        },
    }, indent=2))


if __name__ == "__main__":
    main()
