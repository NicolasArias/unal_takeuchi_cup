from __future__ import annotations

import argparse
import json

from utils.standings_builder import build_standings
from utils.standings_config import PROJECT_ROOT, SCRIPT_DIR, find_latest_stage, load_data
from utils.standings_outputs import write_standings_outputs


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "stage",
        nargs="?",
        help="Season folder under scripts (defaults to the latest season)",
    )
    args = parser.parse_args()

    try:
        stage_name = args.stage or find_latest_stage()
    except ValueError as error:
        parser.error(str(error))

    data_path = SCRIPT_DIR / stage_name / "data.json"
    if not data_path.is_file():
        parser.error(f"No data file found for stage '{stage_name}': {data_path}")

    _, _, _, label, _, _, _ = load_data(data_path)
    output_name = (
        f"Season_{stage_name}_{label}.json"
        if label is not None
        else f"Season_{stage_name}.json"
    )
    detailed_path = (
        PROJECT_ROOT
        / "front"
        / "public"
        / "detailed-seasons"
        / output_name
    )
    previous_detailed = None
    if detailed_path.is_file():
        with detailed_path.open(encoding="utf-8") as detailed_file:
            previous_detailed = json.load(detailed_file)
        if not isinstance(previous_detailed, dict):
            parser.error(f"Cached detailed standings must be an object: {detailed_path}")

    summary, detailed, label = build_standings(
        data_path,
        previous_detailed=previous_detailed,
    )
    summary_path, detailed_path = write_standings_outputs(
        summary,
        detailed,
        stage_name,
        label,
    )
    print(f"Wrote {len(summary)} participants to {summary_path}")
    print(f"Wrote detailed standings to {detailed_path}")


if __name__ == "__main__":
    main()
