from pathlib import Path

from .schemas import Scenario

FIXTURES = Path(__file__).resolve().parents[2] / "data" / "scenarios"
DEFAULT_SCENARIO = "full-pitch-channel"


def load_scenarios() -> list[Scenario]:
    paths = sorted(FIXTURES.glob("*.json"), key=lambda path: (path.stem != "defensive-gap", path.stem))
    return [Scenario.model_validate_json(path.read_text()) for path in paths]


def playable_scenarios() -> list[Scenario]:
    return [scenario for scenario in load_scenarios() if len(scenario.players) == 22]
