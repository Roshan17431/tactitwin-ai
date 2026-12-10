"""Convert local Metrica Home/Away CSVs for the existing tracking importer."""
import argparse
import json
from pathlib import Path

from app.metrica import MAX_RAW, convert_episode
from app.tracking import parse_tracking


def local_text(path):
    if path.stat().st_size > MAX_RAW:
        raise ValueError(f"{path.name} exceeds 40 MiB")
    return path.read_bytes().decode("utf-8")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("home", type=Path)
    cli.add_argument("away", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--events", type=Path)
    cli.add_argument("--period", type=int, required=True)
    cli.add_argument("--first", type=int, required=True)
    cli.add_argument("--last", type=int, required=True)
    cli.add_argument("--stride", type=int, default=3)
    cli.add_argument("--home-keeper", required=True, help="Anonymized ID such as A11")
    cli.add_argument("--away-keeper", required=True, help="Anonymized ID such as B25")
    cli.add_argument("--match", default="Sample Game 1")
    cli.add_argument("--revision", required=True)
    args = cli.parse_args()
    try:
        document = convert_episode(
            local_text(args.home), local_text(args.away), period=args.period, first=args.first, last=args.last,
            stride=args.stride, home_keeper=args.home_keeper, away_keeper=args.away_keeper, match=args.match,
            revision=args.revision, events=local_text(args.events) if args.events else None,
        )
        serialized = json.dumps(document, separators=(",", ":"))
        clip = parse_tracking(serialized, "json")
        with args.output.open("x", encoding="utf-8") as target:
            target.write(serialized)
    except (ValueError, OSError) as error:
        cli.exit(1, f"{error}\n")
    print(f"Converted {len(clip.frames)} frames and {len(clip.lineup)} players to {args.output}")


if __name__ == "__main__":
    main()
