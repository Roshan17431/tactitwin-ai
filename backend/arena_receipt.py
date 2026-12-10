"""Verify and recompute a revealed local Arena receipt."""

import argparse
from pathlib import Path

from app.arena_evaluation import Receipt, reproduce
from app.arena_protocol import source_scenario


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", type=Path)
    args = parser.parse_args()
    try:
        with args.receipt.open("rb") as file:
            raw = file.read(128 * 1024 + 1)
        if len(raw) > 128 * 1024:
            raise ValueError("The receipt exceeds the 128 KiB limit.")
        receipt = Receipt.model_validate_json(raw)
        result = reproduce(receipt, source_scenario(receipt.manifest.scenarioId))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Cannot reproduce receipt: {error}\n")
    print(f"Commitment and all evaluation results verified for {receipt.manifest.id}.")
    print(f"{result.verdict}: {result.reason}")


if __name__ == "__main__":
    main()
