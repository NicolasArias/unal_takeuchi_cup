from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from .atcoder_client import AtCoderClient
from .standings_cache import (
    _find_running_contest,
    _get_cached_contests,
    _merge_running_contest,
)
from .standings_config import UPSOLVING_GRACE_PERIOD, load_data
from .standings_divisions import _build_division_eligibility
from .standings_results import AtCoderDataSource
from .standings_stage import _build_stage


def build_standings(
    data_path: Path,
    client: AtCoderDataSource | None = None,
    now: datetime | None = None,
    previous_detailed: dict[str, Any] | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any], str | None]:
    (
        contest_ids,
        points,
        participant_data,
        label,
        upsolving_bonus,
        tournament_end_date,
        running_contest_window_minutes,
    ) = load_data(data_path)
    if now is None:
        now = datetime.now(timezone.utc)
    if now.tzinfo is None:
        raise ValueError("now must be timezone-aware")

    has_woman_field = any("woman" in participant for participant in participant_data)
    division_eligibility = _build_division_eligibility(
        participant_data,
        has_woman_field,
    )
    eligible_divisions = {
        int(category_id.split("-")[1])
        for category_id, status in division_eligibility.items()
        if not category_id.endswith("-women") and status["eligible"]
    }
    participants = [
        {
            "handle": participant["handle"],
            "division": participant["division"],
            "woman": participant.get("woman", False),
            "fullName": participant.get("fullName"),
            "Institution": participant.get("Institution"),
        }
        for participant in participant_data
        if participant["division"] in eligible_divisions
    ]
    client = client or AtCoderClient()
    season_slug = (
        f"Season_{data_path.parent.name}_{label}"
        if label is not None
        else f"Season_{data_path.parent.name}"
    )
    with data_path.open(encoding="utf-8") as data_file:
        configured_videos = json.load(data_file).get("videos", [])
    if not isinstance(configured_videos, list) or not all(
        isinstance(video, dict) for video in configured_videos
    ):
        raise ValueError("data.json videos must be a list of video submissions")

    processing_window = timedelta(minutes=running_contest_window_minutes)
    cached_contests = _get_cached_contests(contest_ids, previous_detailed)
    cached_running_contest = (
        _find_running_contest(cached_contests, now, processing_window)
        if cached_contests is not None
        else None
    )
    if (
        previous_detailed is not None
        and cached_contests is not None
        and cached_running_contest is not None
    ):
        running_contest = client.get_contest(cached_running_contest.contest_id)
        if (
            running_contest.start == cached_running_contest.start
            and running_contest.end == cached_running_contest.end
            and _find_running_contest([running_contest], now, processing_window)
            is not None
        ):
            target_index = next(
                index
                for index, contest in enumerate(cached_contests)
                if contest.contest_id == running_contest.contest_id
            )
            contests = list(cached_contests)
            contests[target_index] = running_contest
            upsolving_cutoff = (
                max(contest.end for contest in contests if contest.end is not None)
                + UPSOLVING_GRACE_PERIOD
                if all(contest.end is not None for contest in contests)
                else None
            )
            stage, _, _, _, stage_videos = _build_stage(
                client,
                running_contest,
                participants,
                points,
                has_woman_field,
                upsolving_bonus,
                upsolving_cutoff,
                now,
                configured_videos,
                season_slug,
                tournament_end_date,
            )
            summary, detailed = _merge_running_contest(
                previous_detailed,
                running_contest,
                stage,
                stage_videos,
                participants,
                has_woman_field,
                division_eligibility,
                points,
                upsolving_bonus,
                upsolving_cutoff,
                tournament_end_date,
                now,
            )
            return summary, detailed, label

    contests = sorted(
        (client.get_contest(contest_id) for contest_id in contest_ids),
        key=lambda contest: (
            contest.start is None,
            contest.start
            if contest.start is not None
            else datetime.max.replace(tzinfo=timezone.utc),
            contest.contest_id,
        ),
    )
    upsolving_cutoff = (
        max(contest.end for contest in contests if contest.end is not None)
        + UPSOLVING_GRACE_PERIOD
        if all(contest.end is not None for contest in contests)
        else None
    )
    summary = []
    for participant in participants:
        summary_row = {
            "username": participant["handle"],
            "division": participant["division"],
            "totalPoints": 0,
            "stages": [],
        }
        if participant.get("fullName") is not None:
            summary_row["fullName"] = participant["fullName"]
        if participant.get("Institution") is not None:
            summary_row["Institution"] = participant["Institution"]
        summary.append(summary_row)
    summary_by_handle = {
        participant["username"].casefold(): participant for participant in summary
    }
    if has_woman_field:
        for participant, source in zip(summary, participants):
            participant["woman"] = source["woman"]
            if source["woman"]:
                participant["woman_stages"] = []

    detailed_stages = []
    published_videos = []
    for contest in contests:
        stage, general_points, woman_points, started, stage_videos = _build_stage(
            client,
            contest,
            participants,
            points,
            has_woman_field,
            upsolving_bonus,
            upsolving_cutoff,
            now,
            configured_videos,
            season_slug,
            tournament_end_date,
        )
        detailed_stages.append(stage)
        published_videos.extend(stage_videos)
        if started:
            for participant in participants:
                handle_key = participant["handle"].casefold()
                summary_row = summary_by_handle[handle_key]
                summary_row["stages"].append(general_points.get(handle_key, 0))
                if participant["woman"] is True:
                    summary_row["woman_stages"].append(
                        woman_points.get(handle_key, 0)
                    )

    published_videos.sort(
        key=lambda video: (video["submittedAt"], video["id"]),
        reverse=True,
    )

    for participant in summary:
        participant["totalPoints"] = sum(participant["stages"])

    summary.sort(
        key=lambda participant: (
            participant["division"],
            -participant["totalPoints"],
            participant["username"].casefold(),
        )
    )
    return (
        summary,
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
        },
        label,
    )
