from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from .atcoder_models import ContestInfo

__all__ = [
    "_build_summary_from_detailed",
    "_find_running_contest",
    "_get_cached_contests",
    "_merge_running_contest",
]


def _parse_cached_date(value: object) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.utcoffset() is not None else None


def _get_cached_contests(
    contest_ids: list[str],
    previous_detailed: dict[str, Any] | None,
) -> list[ContestInfo] | None:
    if previous_detailed is None:
        return None
    stages = previous_detailed.get("stages")
    if not isinstance(stages, list):
        return None

    stages_by_id = {
        stage.get("id"): stage
        for stage in stages
        if isinstance(stage, dict) and isinstance(stage.get("id"), str)
    }
    if len(stages_by_id) != len(stages) or set(stages_by_id) != set(contest_ids):
        return None

    cached_contests = []
    for stage in stages:
        contest_id = stage["id"]
        name = stage.get("name")
        url = stage.get("url")
        cached_contests.append(
            ContestInfo(
                contest_id=contest_id,
                name=name if isinstance(name, str) else contest_id,
                start=_parse_cached_date(stage.get("startDate")),
                end=_parse_cached_date(stage.get("endDate")),
                url=(
                    url
                    if isinstance(url, str)
                    else f"https://atcoder.jp/contests/{contest_id}"
                ),
                problems=(),
            )
        )
    return cached_contests


def _find_running_contest(
    contests: list[ContestInfo],
    now: datetime,
    processing_window: timedelta,
) -> ContestInfo | None:
    running_contests = [
        contest
        for contest in contests
        if contest.start is not None
        and contest.end is not None
        and contest.start <= now <= contest.end + processing_window
    ]
    return max(
        running_contests,
        key=lambda contest: (contest.start, contest.contest_id),
        default=None,
    )


def _get_stage_cup_points(
    stage: dict[str, Any],
    division_id: str,
    handle: str,
) -> int:
    for division in stage.get("divisions", []):
        if division.get("id") != division_id:
            continue
        for participant in division.get("participants", []):
            if participant.get("username", "").casefold() == handle.casefold():
                return participant.get("cupPoints", 0)
    return 0


def _build_summary_from_detailed(
    participants: list[dict[str, Any]],
    has_woman_field: bool,
    detailed_stages: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    started_stages = [
        stage
        for stage in detailed_stages
        if stage.get("status") not in ("upcoming", "unannounced")
    ]
    summary = []
    for participant in participants:
        handle = participant["handle"]
        division_id = f"division-{participant['division']}"
        stages = [
            _get_stage_cup_points(stage, division_id, handle)
            for stage in started_stages
        ]
        summary_row = {
            "username": handle,
            "division": participant["division"],
            "totalPoints": sum(stages),
            "stages": stages,
        }
        if participant.get("fullName") is not None:
            summary_row["fullName"] = participant["fullName"]
        if participant.get("Institution") is not None:
            summary_row["Institution"] = participant["Institution"]
        if has_woman_field:
            summary_row["woman"] = participant["woman"]
            if participant["woman"]:
                summary_row["woman_stages"] = [
                    _get_stage_cup_points(
                        stage,
                        f"{division_id}-women",
                        handle,
                    )
                    for stage in started_stages
                ]
        summary.append(summary_row)

    summary.sort(
        key=lambda participant: (
            participant["division"],
            -participant["totalPoints"],
            participant["username"].casefold(),
        )
    )
    return summary


def _merge_running_contest(
    previous_detailed: dict[str, Any],
    contest: ContestInfo,
    stage: dict[str, Any],
    stage_videos: list[dict[str, Any]],
    participants: list[dict[str, Any]],
    has_woman_field: bool,
    division_eligibility: dict[str, dict[str, int | bool]],
    points: list[int],
    upsolving_bonus: int,
    upsolving_cutoff: datetime | None,
    tournament_end_date: str | None,
    now: datetime,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    detailed_stages = list(previous_detailed["stages"])
    stage_index = next(
        index
        for index, previous_stage in enumerate(detailed_stages)
        if previous_stage["id"] == contest.contest_id
    )
    detailed_stages[stage_index] = stage

    previous_videos = previous_detailed.get("videos", [])
    if not isinstance(previous_videos, list) or not all(
        isinstance(video, dict) for video in previous_videos
    ):
        raise ValueError("Cached detailed standings videos must be a list")
    published_videos = [
        video
        for video in previous_videos
        if video.get("contestId") != contest.contest_id
    ]
    published_videos.extend(stage_videos)
    published_videos.sort(
        key=lambda video: (video["submittedAt"], video["id"]),
        reverse=True,
    )

    detailed = dict(previous_detailed)
    detailed.update(
        {
            "cupPointsByRank": points,
            "generatedAt": now.isoformat(),
            "tournamentEndDate": tournament_end_date,
            "upsolvingBonus": upsolving_bonus,
            "upsolvingCutoff": (
                upsolving_cutoff.isoformat() if upsolving_cutoff is not None else None
            ),
            "divisionEligibility": division_eligibility,
            "stages": detailed_stages,
            "videos": published_videos,
        }
    )
    summary = _build_summary_from_detailed(
        participants,
        has_woman_field,
        detailed_stages,
    )
    return summary, detailed
