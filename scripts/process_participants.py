"""Build season participant data from the official registration CSV."""

from __future__ import annotations

import argparse
import csv
import json
import re
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Iterable
from urllib.parse import parse_qs, urlparse


SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_CSV = SCRIPT_DIR / "2026_III" / "data.csv"
DEFAULT_JSON = SCRIPT_DIR / "2026_III" / "data.json"
DEFAULT_VIDEOS_CSV = SCRIPT_DIR / "2026_III" / "videos.csv"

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
VIDEO_HEADERS = (
    "Marca temporal",
    "Usuario atcoder",
    "Ronda",
    "Problema",
    "Link del video",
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


def _youtube_video_id(value: str, row_number: int) -> str:
    parsed = urlparse(value.strip())
    host = parsed.netloc.casefold().split(":")[0]
    video_id = ""
    if host in {"youtu.be", "www.youtu.be"}:
        video_id = parsed.path.strip("/").split("/")[0]
    elif host in {"youtube.com", "www.youtube.com", "m.youtube.com"}:
        if parsed.path == "/watch":
            video_id = parse_qs(parsed.query).get("v", [""])[0]
        elif parsed.path.startswith(("/embed/", "/shorts/")):
            video_id = parsed.path.split("/")[2]

    if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id):
        raise ValueError(f"Invalid YouTube video URL on CSV row {row_number}")
    return video_id


def _parse_video_timestamp(value: str, row_number: int) -> str:
    try:
        submitted_at = datetime.strptime(value.strip(), "%d/%m/%Y %H:%M:%S")
    except ValueError as error:
        raise ValueError(
            f"Invalid video timestamp on CSV row {row_number}; "
            "expected DD/MM/YYYY HH:MM:SS"
        ) from error
    colombia_timezone = timezone(timedelta(hours=-5))
    return submitted_at.replace(tzinfo=colombia_timezone).isoformat()


def read_videos(csv_path: Path, season: dict[str, object]) -> list[dict[str, object]]:
    contests = season.get("contests")
    if not isinstance(contests, list) or not all(
        isinstance(contest, str) for contest in contests
    ):
        raise ValueError("Season data must contain a list of contest IDs")

    participants = season.get("participants")
    if not isinstance(participants, list):
        raise ValueError("Season data must contain a participants list")
    participant_handles = {
        participant["handle"].casefold()
        for participant in participants
        if isinstance(participant, dict)
        and isinstance(participant.get("handle"), str)
    }
    existing_videos = season.get("videos", [])
    existing_approval = {
        video["youtubeId"]: video.get("approved", False)
        for video in existing_videos
        if isinstance(video, dict) and isinstance(video.get("youtubeId"), str)
    } if isinstance(existing_videos, list) else {}

    with csv_path.open("r", encoding="utf-8-sig", newline="") as csv_file:
        reader = csv.DictReader(csv_file)
        headers = set(reader.fieldnames or [])
        missing = [header for header in VIDEO_HEADERS if header not in headers]
        if missing:
            raise ValueError(
                "The videos CSV is missing required columns: " + ", ".join(missing)
            )

        videos = []
        seen_ids = set()
        for row_number, row in enumerate(reader, start=2):
            handle = (row["Usuario atcoder"] or "").strip()
            round_match = re.fullmatch(
                r"Ronda\s+(\d+)", (row["Ronda"] or "").strip(), re.I
            )
            problem = (row["Problema"] or "").strip().upper()
            url = (row["Link del video"] or "").strip()
            if not handle or handle.casefold() not in participant_handles:
                raise ValueError(
                    f"Unknown or missing AtCoder participant on videos CSV row {row_number}"
                )
            if round_match is None:
                raise ValueError(f"Invalid round on videos CSV row {row_number}")
            round_number = int(round_match.group(1))
            if round_number < 1 or round_number > len(contests):
                raise ValueError(f"Unknown round on videos CSV row {row_number}")
            if not re.fullmatch(r"[A-Z][A-Z0-9]*", problem):
                raise ValueError(f"Invalid problem letter on videos CSV row {row_number}")
            video_id = _youtube_video_id(url, row_number)
            if video_id in seen_ids:
                raise ValueError(f"Duplicate YouTube video on CSV row {row_number}")
            seen_ids.add(video_id)

            approved = existing_approval.get(video_id, False)
            if "Aprobado" in headers:
                approval = (row.get("Aprobado") or "").strip()
                if approval and approval.casefold() not in {
                    "sí", "si", "yes", "true", "no", "false",
                }:
                    raise ValueError(f"Invalid approval status on CSV row {row_number}")
                approved = _is_yes(approval)

            videos.append(
                {
                    "handle": handle,
                    "contestId": contests[round_number - 1],
                    "problemId": f"{contests[round_number - 1]}_{problem.casefold()}",
                    "youtubeId": video_id,
                    "youtubeUrl": url,
                    "submittedAt": _parse_video_timestamp(
                        row["Marca temporal"] or "", row_number
                    ),
                    "approved": approved,
                }
            )

    return videos


def update_participants(
    json_path: Path,
    participants: Iterable[dict[str, object]],
    videos: Iterable[dict[str, object]] | None = None,
) -> None:
    with json_path.open("r", encoding="utf-8") as json_file:
        season = json.load(json_file)

    if not isinstance(season, dict):
        raise ValueError("Season data must be a JSON object")

    season["participants"] = list(participants)
    if videos is not None:
        season["videos"] = list(videos)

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
    parser.add_argument(
        "--videos-csv",
        type=Path,
        default=DEFAULT_VIDEOS_CSV,
        help=f"Video submissions CSV path (default: {DEFAULT_VIDEOS_CSV})",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    csv_path = args.csv.resolve()
    json_path = args.json.resolve()
    videos_csv_path = args.videos_csv.resolve()

    participants = read_participants(csv_path)
    with json_path.open("r", encoding="utf-8") as json_file:
        season = json.load(json_file)
    if not isinstance(season, dict):
        raise ValueError("Season data must be a JSON object")
    season["participants"] = participants
    videos = read_videos(videos_csv_path, season)
    update_participants(json_path, participants, videos)
    print(
        f"Updated {json_path} with {len(participants)} participants "
        f"from {csv_path} and {len(videos)} video submissions "
        f"from {videos_csv_path}"
    )


if __name__ == "__main__":
    main()
