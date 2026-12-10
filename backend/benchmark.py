"""Measure warmed loopback API requests using the small-sided or full-pitch demo edit."""
import argparse
import json
from pathlib import Path
from time import perf_counter
from urllib.request import Request, urlopen

import numpy as np

FIXTURES = Path(__file__).resolve().parent.parent / "data" / "scenarios"


def measure(base_url, endpoint, payload, samples):
    body = json.dumps(payload).encode()
    times = []
    response = None
    size = 0
    for index in range(samples + 1):
        request = Request(f"{base_url}/api/{endpoint}", data=body, headers={"Content-Type": "application/json"})
        started = perf_counter()
        with urlopen(request, timeout=25) as reply:
            raw = reply.read()
            response = json.loads(raw)
            size = len(raw)
        if index > 0:
            times.append(1000 * (perf_counter() - started))
    return response, dict(samples=samples, p50_ms=float(np.median(times)), p95_ms=float(np.percentile(times, 95)), response_bytes=size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="Local backend or frontend proxy")
    parser.add_argument("--samples", type=int, default=20)
    parser.add_argument("--trials", type=int, default=256)
    parser.add_argument("--fixture", choices=["defensive-gap", "full-pitch-channel"], default="defensive-gap")
    parser.add_argument("--v3", action="store_true", help="Also measure strategy, path grouping, and coach analysis")
    parser.add_argument("--max-defenders", type=int, choices=[1, 2])
    args = parser.parse_args()
    if args.samples < 1 or not 1 <= args.trials <= 1000:
        parser.error("Use a positive sample count and 1–1000 trials.")
    fixture = FIXTURES / f"{args.fixture}.json"
    source = json.loads(fixture.read_text())
    edited = json.loads(fixture.read_text())
    full_pitch = args.fixture == "full-pitch-channel"
    max_defenders = args.max_defenders or (2 if full_pitch else 1)
    edit_x, edit_y = (86, 26) if full_pitch else (41.4, 14)
    for player in edited["players"]:
        if player["id"] == "B4":
            player.update(x=edit_x, y=edit_y)
    options = {"seed": source["seed"], "trials": args.trials, "horizon": 10}
    simulation, sim_times = measure(args.url, "simulate", {"scenario": source, **options}, args.samples)
    comparison, compare_times = measure(args.url, "compare", {"original": source, "edited": edited, **options}, args.samples)
    optimization, opt_times = measure(args.url, "optimize", {"original": source, "scenario": edited, "maxDefenders": max_defenders, **options}, args.samples)
    validation = optimization["validation"]
    report = {
        "fixture": args.fixture,
        "settings": options,
        "simulate": {**sim_times, "outcomes": simulation["metrics"]["outcomes"]},
        "compare": {**compare_times, "delta": comparison["delta"]},
        "optimize": {
            **opt_times,
            "accepted": optimization["accepted"],
            "generated": optimization["generatedCount"],
            "ranked": len(optimization["candidates"]),
            "max_defenders": optimization["maxDefenders"],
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
    }
    if args.v3:
        low_block = {"policy": "low-block"}
        counter = {"policy": "zonal", "attackStyle": "direct"}
        tasks = {
            "strategy_two_variants": ("strategy", {"scenario": source, "variants": [low_block, counter]}),
            "branch_explorer": ("branches", {"original": source, "edited": {**source, **low_block}}),
            "assistant_strategy_analysis": ("strategy", {"scenario": source, "variants": [low_block]}),
            "spatial_analysis": ("analytics", {"scenario": source}),
        }
        for name, (endpoint, payload) in tasks.items():
            settings = options if endpoint != "analytics" else {}
            _, timing = measure(args.url, endpoint, {**payload, **settings}, args.samples)
            report[name] = timing
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
