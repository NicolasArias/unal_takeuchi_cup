"""Build season participant data from the official registration CSV."""

from __future__ import annotations

import argparse
import csv
import json
import re
import tempfile
from pathlib import Path
from typing import Iterable


SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_CSV = SCRIPT_DIR / "2026_III" / "data.csv"
DEFAULT_JSON = SCRIPT_DIR / "2026_III" / "data.json"

REGIONAL_HEADER = "¿Has participado en dos o más maratones regionales?"
WOMEN_DIVISION_1_HEADER = "¿Deseas participar también en la categoría Mujeres División 1?"
WOMEN_DIVISION_2_HEADER = "¿Deseas participar también en la categoría Mujeres División 2?"
REQUIRED_HEADERS = (
    "Nombre completo",
    "Usuario de AtCoder (si no tienes regístralo aquí)",
    REGIONAL_HEADER,
    "¿Qué universidad, colegio o institución colombiana representas?",
    WOMEN_DIVISION_1_HEADER,
    WOMEN_DIVISION_2_HEADER,
)


def _is_yes(value: str | None) -> bool:
    if value is None:
        return False
    normalized = value.strip().casefold()
    return normalized in {"sí", "si", "yes", "true"}


def format_full_name(full_name: str) -> str:
    normalized = " ".join(full_name.strip().casefold().split())
    return re.sub(
        r"(^|[\s\-'\u2019])([^\s\-'\u2019])",
        lambda match: match.group(1) + match.group(2).upper(),
        normalized,
    )


def read_participants(csv_path: Path) -> list[dict[str, object]]:
    with csv_path.open("r", encoding="utf-8-sig", newline="") as csv_file:
        reader = csv.DictReader(csv_file)
        headers = set(reader.fieldnames or [])
        missing = [header for header in REQUIRED_HEADERS if header not in headers]
        if missing:
            raise ValueError(
                "The CSV is missing required columns: " + ", ".join(missing)
            )

        participants: list[dict[str, object]] = []
        seen_handles: set[str] = set()

        for row_number, row in enumerate(reader, start=2):
            full_name = format_full_name(row["Nombre completo"] or "")
            handle = (
                row["Usuario de AtCoder (si no tienes regístralo aquí)"] or ""
            ).strip()
            institution = (
                row["¿Qué universidad, colegio o institución colombiana representas?"]
                or ""
            ).strip()

            if not full_name:
                raise ValueError(f"Missing full name on CSV row {row_number}")
            if not handle:
                raise ValueError(
                    f"Missing AtCoder handle for {full_name} on CSV row {row_number}"
                )
            if not institution:
                raise ValueError(
                    f"Missing institution for {full_name} on CSV row {row_number}"
                )

            normalized_handle = handle.casefold()
            if normalized_handle in seen_handles:
                raise ValueError(
                    f"Duplicate AtCoder handle {handle!r} on CSV row {row_number}"
                )
            seen_handles.add(normalized_handle)

            division = 1 if _is_yes(row[REGIONAL_HEADER]) else 2
            women_division_1 = _is_yes(row[WOMEN_DIVISION_1_HEADER])
            women_division_2 = _is_yes(row[WOMEN_DIVISION_2_HEADER])

            if women_division_1 and division != 1:
                raise ValueError(
                    f"{full_name} selected Women Division 1 but is in general Division {division}"
                )
            if women_division_2 and division != 2:
                raise ValueError(
                    f"{full_name} selected Women Division 2 but is in general Division {division}"
                )
            if women_division_1 and women_division_2:
                raise ValueError(
                    f"{full_name} selected both women's divisions"
                )

            # Format full name: capitalize first letter of each word
            formatted_full_name = format_full_name(full_name)

            participants.append(
                {
                    "handle": handle,
                    "division": division,
                    "woman": women_division_1 or women_division_2,
                    "fullName": formatted_full_name,
                    "Institution": institution,
                }
            )

    return participants


def update_participants(json_path: Path, participants: Iterable[dict[str, object]]) -> None:
    with json_path.open("r", encoding="utf-8") as json_file:
        season = json.load(json_file)

    if not isinstance(season, dict):
        raise ValueError("Season data must be a JSON object")

    season["participants"] = list(participants)

    json_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        "w",
        encoding="utf-8",
        dir=json_path.parent,
        prefix=f".{json_path.name}.",
        suffix=".tmp",
        delete=False,
    ) as temp_file:
        json.dump(season, temp_file, ensure_ascii=False, indent=4)
        temp_file.write("\n")
        temp_path = Path(temp_file.name)

    temp_path.replace(json_path)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Update season participant data from a registration CSV"
    )
    parser.add_argument(
        "--csv",
        type=Path,
        default=DEFAULT_CSV,
        help=f"Registration CSV path (default: {DEFAULT_CSV})",
    )
    parser.add_argument(
        "--json",
        type=Path,
        default=DEFAULT_JSON,
        help=f"Season data JSON path (default: {DEFAULT_JSON})",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    csv_path = args.csv.resolve()
    json_path = args.json.resolve()

    participants = read_participants(csv_path)
    update_participants(json_path, participants)
    print(
        f"Updated {json_path} with {len(participants)} participants "
        f"from {csv_path}"
    )


if __name__ == "__main__":
    main()
