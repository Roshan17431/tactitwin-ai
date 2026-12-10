"""Measure warmed loopback API requests using the small-sided or full-pitch demo edit."""
import argparse
import json
from collections import Counter
from pathlib import Path
from time import perf_counter, sleep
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


def measure_robust(base_url, scenario, options, samples):
    url = f"{base_url}/api/robust"
    engine_times, end_to_end = [], []
    for index in range(samples + 1):
        # Vary the seed to measure actual fresh searches instead of the result cache.
        payload = dict(options, scenario=scenario, seed=(options["seed"] + index) % 2**32,
                       styles=["standard", "direct", "possession"])
        request = Request(url, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
        start = perf_counter()
        with urlopen(request, timeout=25) as reply:
            job = json.load(reply)["id"]
        while True:
            with urlopen(f"{url}/{job}", timeout=25) as reply:
                raw = reply.read()
                state = json.loads(raw)
            if state["status"] != "running":
                break
            if perf_counter() - start > 30:
                raise TimeoutError("Robust benchmark exceeded 30 seconds")
            sleep(.06)
        if state["status"] != "complete":
            raise RuntimeError(state["error"] or state["status"])
        result = state["result"]
        if index:
            engine_times.append(result["elapsedMs"])
            end_to_end.append((perf_counter() - start) * 1000)
    return {
        "samples": samples, "seed_range": [options["seed"] + 1, options["seed"] + samples],
        "p50_ms": float(np.median(end_to_end)), "p95_ms": float(np.percentile(end_to_end, 95)),
        "worker_p50_ms": float(np.median(engine_times)), "worker_p95_ms": float(np.percentile(engine_times, 95)),
        "response_bytes": len(raw), "screened": result["screeningCandidates"], "legal": result["legalCandidates"],
        "search_trials_per_style": result["searchTrials"], "styles": len(result["rows"]),
    }


def measure_arena(base_url, samples):
    prefix = f"{base_url}/api/arena/challenges"
    timings = {key: [] for key in ("human_submission", "machine", "evaluation", "total")}
    durations = {"machine_worker": [], "evaluation_worker": []}
    verdicts = Counter()

    def request(path, payload=None):
        data = None if payload is None else json.dumps(payload).encode()
        with urlopen(Request(prefix + path, data=data, headers={"Content-Type": "application/json"}), timeout=30) as reply:
            raw = reply.read()
        return json.loads(raw), len(raw)

    def complete(id_, path):
        started = perf_counter()
        status, size = request(f"/{id_}/{path}", {})
        while status["operation"]:
            if perf_counter() - started > 30:
                raise TimeoutError(f"Arena benchmark timed out during {path}")
            sleep(.06)
            status, size = request(f"/{id_}")
        if status["error"] or status["state"] == "cancelled":
            raise RuntimeError(status["error"] or status["state"])
        return status, size, (perf_counter() - started) * 1000

    for index in range(samples + 1):
        before = perf_counter()
        opened, _ = request("", {"pool": "full"})
        id_ = opened["manifest"]["id"]
        sent = perf_counter()
        request(f"/{id_}/submit-human", {"moves": [{"id": "B4", "x": 41.4, "y": 14}]})
        human_ms = (perf_counter() - sent) * 1000
        _, _, design_ms = complete(id_, "submit-machine")
        revealed, size, eval_ms = complete(id_, "evaluate")
        receipt = revealed["receipt"]
        if index:
            for key, value in (("human_submission", human_ms), ("machine", design_ms), ("evaluation", eval_ms),
                               ("total", (perf_counter() - before) * 1000)):
                timings[key].append(value)
            durations["machine_worker"].append(receipt["machineDesign"]["durationMs"])
            durations["evaluation_worker"].append(receipt["evaluation"]["durationMs"])
            verdicts[receipt["evaluation"]["verdict"]] += 1

    def percentiles(values):
        return {"p50_ms": float(np.median(values)), "p95_ms": float(np.percentile(values, 95))}

    return {"samples": samples, "trials_per_style": receipt["manifest"]["trials"],
            "test_styles": len(receipt["manifest"]["opponents"]), "response_bytes": size,
            "verdict_counts": dict(verdicts),
            **{key: percentiles(values) for key, values in (timings | durations).items()}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="Local backend or frontend proxy")
    parser.add_argument("--samples", type=int, default=20)
    parser.add_argument("--trials", type=int, default=256)
    parser.add_argument("--fixture", choices=["defensive-gap", "full-pitch-channel"], default="defensive-gap")
    parser.add_argument("--v3", action="store_true", help="Also measure strategy, path grouping, and coach analysis")
    parser.add_argument("--v4", action="store_true", help="Also measure threat and independently computed robust searches")
    parser.add_argument("--arena", action="store_true", help="Also measure fresh three-style Arena rounds")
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
    if args.v4:
        _, report["cached_threat"] = measure(args.url, "analytics", {"scenario": source, "includeThreat": True}, args.samples)
        report["robust"] = measure_robust(args.url, source, options, args.samples)
    if args.arena:
        report["arena"] = measure_arena(args.url, args.samples)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
