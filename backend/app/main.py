from time import perf_counter

from fastapi import FastAPI, HTTPException, Response

from .analytics import analyze
from .branches import branch_analysis
from .comparison import compare
from .engine import MODEL, simulate
from .optimizer import optimize
from .scenarios import load_scenarios
from .tracking import LOCAL_MATCH, MAX_FILE_BYTES, SAMPLE, TrackingImport, TrackingUpload, import_tracking
from .strategy import strategy_lab
from .schemas import BranchAnalysis, StrategyLab, StrategyRequest, Analytics, AnalyticsRequest, CompareRequest, Comparison, Optimization, OptimizeRequest, Scenario, SimulateRequest, Simulation

app = FastAPI(title="TactiTwin AI", version="0.1.0")


@app.get("/api/health")
def health():
    return {"status": "ok", "model": MODEL}



@app.get("/api/scenarios")
def scenarios() -> list[Scenario]:
    return load_scenarios()


@app.post("/api/simulate")
def run_simulation(request: SimulateRequest) -> Simulation:
    return simulate(request.scenario, seed=request.seed, trials=request.trials, horizon=request.horizon)


@app.post("/api/compare")
def compare_setups(request: CompareRequest) -> Comparison:
    try:
        return compare(request.original, request.edited, seed=request.seed, trials=request.trials, horizon=request.horizon)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/optimize")
def optimize_setup(request: OptimizeRequest, response: Response) -> Optimization:
    started = perf_counter()
    try:
        result = optimize(request)
        response.headers["Server-Timing"] = f"optimization;dur={(perf_counter() - started) * 1000:.1f}"
        return result
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/analytics")
def analyze_setup(request: AnalyticsRequest) -> Analytics:
    try:
        return analyze(request.scenario, request.frame)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/tracking")
def tracking_upload(request: TrackingUpload) -> TrackingImport:
    try:
        return import_tracking(request.content, request.format)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/tracking/sample")
def tracking_sample() -> TrackingImport:
    return import_tracking(SAMPLE.read_text(encoding="utf-8"), "csv")


@app.post("/api/strategy", response_model=StrategyLab)
def run_strategy_lab(request: StrategyRequest):
    return strategy_lab(request)


@app.post("/api/branches")
def explore_branches(request: CompareRequest, response: Response) -> BranchAnalysis:
    started = perf_counter()
    try:
        result = branch_analysis(request)
        response.headers["Server-Timing"] = f"branches;dur={(perf_counter() - started) * 1000:.1f}"
        return result
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/tracking/local-match")
def tracking_local_match() -> TrackingImport:
    try:
        with LOCAL_MATCH.open("rb") as source:
            data = source.read(MAX_FILE_BYTES + 1)
        if len(data) > MAX_FILE_BYTES:
            raise ValueError("The local match exceeds 1 MiB")
        result = import_tracking(data.decode("utf-8"), "json")
        if result.clip.metadata.kind != "observed" or not result.clip.metadata.lineage:
            raise ValueError("The local match must be an observed clip prepared with the Metrica adapter")
        return result
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail="No local Metrica episode. Import a file or load the synthetic sample.") from error
    except (ValueError, OSError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
