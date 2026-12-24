from __future__ import annotations

from datetime import datetime
from typing import Any

from .atcoder_models import ContestInfo
from .standings_divisions import _apply_video_submissions, _build_divisions
from .standings_results import AtCoderDataSource, _build_official_results, _build_provisional_results

__all__ = ["_build_stage"]


def _build_stage(
    client: AtCoderDataSource,
    contest: ContestInfo,
    participants: list[dict[str, Any]],
    points: list[int],
    has_woman_field: bool,
    upsolving_bonus: int,
    upsolving_cutoff: datetime | None,
    now: datetime,
    video_submissions: list[dict[str, Any]],
    season_slug: str,
    tournament_end_date: str | None,
) -> tuple[dict[str, Any], dict[str, int], dict[str, int], bool, list[dict[str, Any]]]:
    if contest.start is None or contest.end is None:
        status = "unannounced"
        participant_results = {
            participant["handle"].casefold(): {
                "atcoderRank": None,
                "totalPoints": 0,
                "active": False,
                "solvedProblems": [],
            }
            for participant in participants
        }
    elif now < contest.start:
        status = "upcoming"
        participant_results = {
            participant["handle"].casefold(): {
                "atcoderRank": None,
                "totalPoints": 0,
                "active": False,
                "solvedProblems": [],
            }
            for participant in participants
        }
    elif now < contest.end:
        status = "provisional"
        participant_results = _build_provisional_results(
            client,
            contest,
            participants,
            upsolving_bonus,
            upsolving_cutoff,
            now,
        )
    else:
        official_rows = client.fetch_contest_results(contest.contest_id)
        if official_rows:
            status = "official"
            participant_results = _build_official_results(
                client,
                contest,
                participants,
                official_rows,
                upsolving_bonus,
                upsolving_cutoff,
                now,
            )
        else:
            status = "provisional"
            participant_results = _build_provisional_results(
                client,
                contest,
                participants,
                upsolving_bonus,
                upsolving_cutoff,
                now,
            )

    published_videos = _apply_video_submissions(
        participant_results,
        participants,
        contest,
        video_submissions,
        season_slug,
        now,
        tournament_end_date,
    )
    divisions, general_points, woman_points = _build_divisions(
        participants,
        participant_results,
        points,
        has_woman_field,
    )
    problems = []
    if status in ("provisional", "official"):
        problems = [
            {
                "id": problem.problem_id,
                "index": problem.index,
                "name": problem.name,
                "officialScore": problem.score,
            }
            for problem in (
                client.get_problem(contest, problem)
                for problem in client.get_problems(contest)
            )
        ]
    stage = {
        "id": contest.contest_id,
        "name": contest.name,
        "startDate": contest.start.isoformat() if contest.start else None,
        "endDate": contest.end.isoformat() if contest.end else None,
        "url": contest.url,
        "status": status,
        "problems": problems,
        "divisions": divisions,
    }
    return (
        stage,
        general_points,
        woman_points,
        status not in ("upcoming", "unannounced"),
        published_videos,
    )
