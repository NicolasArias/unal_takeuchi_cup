from __future__ import annotations

import json
import re
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = SCRIPT_DIR.parent
STAGE_ORDER = {"I": 1, "II": 2, "III": 3}
STAGE_PATTERN = re.compile(r"^(?P<year>\d{4})_(?P<stage>I|II|III)$")
UPSOLVING_GRACE_PERIOD = timedelta(days=7)
MINIMUM_DIVISION_PARTICIPANTS = 3


def load_data(
    data_path: Path,
) -> tuple[
    list[str],
    list[int],
    list[dict[str, Any]],
    str | None,
    int,
    str | None,
    int,
]:
    with data_path.open(encoding="utf-8") as data_file:
        data = json.load(data_file)

    if not isinstance(data, dict):
        raise ValueError("Season data must be a JSON object")

    contests = data.get("contests")
    points = data.get("points")
    participants = data.get("participants")
    label = data.get("label")
    upsolving_bonus = data.get("upsolvingBonus")
    tournament_end_date = data.get("endDate")
    running_contest_window = data.get("runningContestProcessWindowInMinutes", 0)

    if not isinstance(contests, list) or not all(
        isinstance(item, str) and item for item in contests
    ):
        raise ValueError("data.json must contain a list of contest IDs")
    if not contests:
        raise ValueError("data.json must contain at least one contest ID")
    if len(set(contests)) != len(contests):
        raise ValueError("data.json cannot contain duplicate contest IDs")
    if not isinstance(points, list) or not all(
        type(item) is int and item >= 0 for item in points
    ):
        raise ValueError("data.json must contain a list of non-negative integer points")
    if type(upsolving_bonus) is not int or not 0 <= upsolving_bonus <= 100:
        raise ValueError("data.json upsolvingBonus must be an integer from 0 to 100")
    if type(running_contest_window) is not int or running_contest_window < 0:
        raise ValueError(
            "data.json runningContestProcessWindowInMinutes must be a "
            "non-negative integer"
        )
    if not isinstance(participants, list) or not all(
        isinstance(item, dict) for item in participants
    ):
        raise ValueError("data.json must contain a participants list")
    videos = data.get("videos", [])
    if not isinstance(videos, list) or not all(isinstance(item, dict) for item in videos):
        raise ValueError("data.json videos must be a list of video submissions")
    if label is not None and not isinstance(label, str):
        raise ValueError("data.json label must be a string")
    if tournament_end_date is not None:
        if not isinstance(tournament_end_date, str) or not tournament_end_date.strip():
            raise ValueError(
                "data.json endDate must be a timezone-aware ISO 8601 date-time string"
            )
        try:
            parsed_end_date = datetime.fromisoformat(
                tournament_end_date.replace("Z", "+00:00")
            )
        except ValueError as error:
            raise ValueError(
                "data.json endDate must be a timezone-aware ISO 8601 date-time string"
            ) from error
        if parsed_end_date.utcoffset() is None:
            raise ValueError(
                "data.json endDate must be a timezone-aware ISO 8601 date-time string"
            )

    seen_handles: set[str] = set()
    for participant in participants:
        handle = participant.get("handle")
        division = participant.get("division")
        if not isinstance(handle, str) or not handle.strip():
            raise ValueError("Every participant must have a non-empty handle")
        if type(division) is not int or division not in (1, 2):
            raise ValueError(f"Unsupported division {division} for {handle}")
        if "woman" in participant and not isinstance(participant["woman"], bool):
            raise ValueError(f"woman must be a boolean for {handle}")

        normalized_handle = handle.casefold()
        if normalized_handle in seen_handles:
            raise ValueError(f"Duplicate participant handle: {handle}")
        seen_handles.add(normalized_handle)

    for video in videos:
        handle = video.get("handle")
        contest_id = video.get("contestId")
        problem_id = video.get("problemId")
        youtube_id = video.get("youtubeId")
        submitted_at = video.get("submittedAt")
        if not isinstance(handle, str) or handle.casefold() not in seen_handles:
            raise ValueError("Every video must reference a registered participant handle")
        if contest_id not in contests or not isinstance(contest_id, str):
            raise ValueError(f"Unsupported contest for video submitted by {handle}")
        if (
            not isinstance(problem_id, str)
            or not problem_id.startswith(f"{contest_id}_")
        ):
            raise ValueError(f"Invalid problem ID for video submitted by {handle}")
        if not isinstance(youtube_id, str) or not re.fullmatch(
            r"[A-Za-z0-9_-]{11}", youtube_id
        ):
            raise ValueError(f"Invalid YouTube video ID for {handle}")
        if not isinstance(video.get("youtubeUrl"), str) or not video["youtubeUrl"]:
            raise ValueError(f"Missing YouTube URL for video submitted by {handle}")
        if type(video.get("approved")) is not bool:
            raise ValueError(f"Video approval status must be boolean for {handle}")
        if not isinstance(submitted_at, str):
            raise ValueError(f"Missing video submission date for {handle}")
        try:
            parsed_submitted_at = datetime.fromisoformat(
                submitted_at.replace("Z", "+00:00")
            )
        except ValueError as error:
            raise ValueError(f"Invalid video submission date for {handle}") from error
        if parsed_submitted_at.utcoffset() is None:
            raise ValueError(f"Video submission date must include a timezone for {handle}")

    return (
        contests,
        points,
        participants,
        label,
        upsolving_bonus,
        tournament_end_date,
        running_contest_window,
    )


def find_latest_stage() -> str:
    candidates = []
    for directory in SCRIPT_DIR.iterdir():
        match = STAGE_PATTERN.fullmatch(directory.name)
        if directory.is_dir() and match and (directory / "data.json").is_file():
            candidates.append(
                (
                    int(match.group("year")),
                    STAGE_ORDER[match.group("stage")],
                    directory.name,
                )
            )

    if not candidates:
        raise ValueError(
            "No season folders matching YYYY_I, YYYY_II, or YYYY_III were found"
        )
    return max(candidates)[2]
