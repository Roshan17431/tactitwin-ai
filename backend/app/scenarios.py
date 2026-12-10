from pathlib import Path

from .schemas import Scenario

FIXTURES = Path(__file__).resolve().parents[2] / "data" / "scenarios"


def load_scenarios() -> list[Scenario]:
    paths = sorted(FIXTURES.glob("*.json"), key=lambda path: (path.stem != "defensive-gap", path.stem))
    return [Scenario.model_validate_json(path.read_text()) for path in paths]
