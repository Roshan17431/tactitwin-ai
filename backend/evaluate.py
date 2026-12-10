"""Build an offline aggregate model card from declared Metrica CSV match groups."""
from argparse import ArgumentParser
from pathlib import Path

from app.evaluation import MODEL_CARD, evaluate


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--out", type=Path, default=MODEL_CARD)
    args = parser.parse_args()
    try:
        result = evaluate(args.manifest)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        temporary = args.out.with_suffix(args.out.suffix + ".tmp")
        temporary.write_text(result.model_dump_json(indent=2) + "\n")
        temporary.replace(args.out)
    except (OSError, ValueError) as error:
        parser.exit(2, f"{error}\n")
    print(f"{len(result.matches)} match groups · {sum(len(match.selected) for match in result.matches)} windows · "
          f"{result.elapsedMs:.0f} ms · {result.configHash[:16]}")
    print(args.out)


if __name__ == "__main__":
    main()
