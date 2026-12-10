from time import perf_counter

from fastapi import FastAPI, HTTPException, Response

from .analytics import analyze, cached_threat
from .arena import router as arena_router
from .branches import branch_analysis
from .comparison import compare
from .engine import MODEL, simulate
from .evaluation import CARD_LIMIT, MODEL_CARD, ModelCard
from .optimizer import optimize
from .scenarios import playable_scenarios
from .tracking import LOCAL_MATCH, MAX_FILE_BYTES, SAMPLE, TrackingImport, TrackingUpload, import_tracking
from .robust import RobustJobs, RobustRequest
from .strategy import strategy_lab
from .schemas import AttackStyle, BranchAnalysis, StrategyLab, StrategyRequest, Analytics, AnalyticsRequest, CompareRequest, Comparison, Optimization, OptimizeRequest, Scenario, SimulateRequest, Simulation

app = FastAPI(title="TactiTwin AI", version="0.1.0")
robust_jobs = RobustJobs()
app.include_router(arena_router)


@app.get("/api/health")
def health():
    return {"status": "ok", "model": MODEL}



@app.get("/api/scenarios")
def scenarios() -> list[Scenario]:
    return playable_scenarios()


def require_full_lineups(*scenarios: Scenario):
    if any(len(scenario.players) != 22 for scenario in scenarios):
        raise HTTPException(status_code=422, detail="Play requires 11 players per team, including one goalkeeper per team.")


@app.post("/api/simulate")
def run_simulation(request: SimulateRequest) -> Simulation:
    require_full_lineups(request.scenario)
    return simulate(request.scenario, seed=request.seed, trials=request.trials, horizon=request.horizon)


@app.post("/api/compare")
def compare_setups(request: CompareRequest) -> Comparison:
    require_full_lineups(request.original, request.edited)
    try:
        return compare(request.original, request.edited, seed=request.seed, trials=request.trials, horizon=request.horizon)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/optimize")
def optimize_setup(request: OptimizeRequest, response: Response) -> Optimization:
    require_full_lineups(request.scenario, request.original or request.scenario)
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
        if request.includeThreat:
            return cached_threat(request.scenario.model_dump_json(), request.frame.model_dump_json() if request.frame else None,
                                 request.observed, request.ballKnown)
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
    require_full_lineups(request.scenario)
    return strategy_lab(request)


@app.post("/api/branches")
def explore_branches(request: CompareRequest, response: Response) -> BranchAnalysis:
    require_full_lineups(request.original, request.edited)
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
        enhanced = LOCAL_MATCH.with_name("metrica-episode-v4.json")
        with (enhanced if enhanced.is_file() else LOCAL_MATCH).open("rb") as source:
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


@app.post("/api/robust", status_code=202)
def start_robust(request: RobustRequest):
    require_full_lineups(request.scenario)
    try:
        return {"id": robust_jobs.start(request)}
    except RuntimeError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@app.get("/api/robust/{job_id}")
def robust_status(job_id: str):
    try:
        return robust_jobs.status(job_id)
    except KeyError as error:
        raise HTTPException(status_code=404, detail="Robust search expired. Run it again.") from error


@app.delete("/api/robust/{job_id}", status_code=204)
def cancel_robust(job_id: str):
    try:
        robust_jobs.cancel(job_id)
    except KeyError:
        pass


@app.get("/api/robust/{job_id}/replay/{style}")
def robust_replay(job_id: str, style: AttackStyle):
    try:
        comparison, before, after = robust_jobs.replay(job_id, style)
        return {"comparison": comparison, "pair": {"original": before, "edited": after}}
    except KeyError as error:
        raise HTTPException(status_code=404, detail="Robust search expired. Run it again.") from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/model-card")
def model_card() -> ModelCard | None:
    try:
        with MODEL_CARD.open("rb") as handle:
            data = handle.read(CARD_LIMIT + 1)
        if len(data) > CARD_LIMIT:
            raise ValueError("Model card exceeds the local size limit")
        return ModelCard.model_validate_json(data)
    except FileNotFoundError:
        return None
    except (ValueError, OSError) as error:
        raise HTTPException(status_code=422, detail="Local model card is unreadable. Re-run the offline evaluator.") from error
