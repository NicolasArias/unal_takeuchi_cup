from __future__ import annotations

from datetime import datetime
from typing import Any

from .atcoder_models import ContestInfo
from .standings_config import MINIMUM_DIVISION_PARTICIPANTS
from .standings_results import _calculate_upsolving_bonus

__all__ = [
    "_apply_video_submissions",
    "_build_division_eligibility",
    "_build_divisions",
]


def _build_divisions(
    participants: list[dict[str, Any]],
    participant_results: dict[str, dict[str, Any]],
    points: list[int],
    has_woman_field: bool,
) -> tuple[list[dict[str, Any]], dict[str, int], dict[str, int]]:
    categories = [
        ("division-1", 1, False),
        ("division-2", 2, False),
    ]
    if has_woman_field:
        categories.extend(
            [
                ("division-1-women", 1, True),
                ("division-2-women", 2, True),
            ]
        )

    divisions = []
    general_cup_points: dict[str, int] = {}
    woman_cup_points: dict[str, int] = {}

    for category_id, division, women_only in categories:
        members = [
            participant
            for participant in participants
            if participant["division"] == division
            and (not women_only or participant.get("woman") is True)
        ]
        if len(members) < MINIMUM_DIVISION_PARTICIPANTS:
            continue

        active = [
            participant
            for participant in members
            if participant_results[participant["handle"].casefold()]["active"]
        ]

        def ranking_key(
            participant: dict[str, Any],
        ) -> tuple[int | float, int | float, int | float, str]:
            result = participant_results[participant["handle"].casefold()]
            atcoder_rank = result["atcoderRank"]
            last_solved_at = result.get("lastSolvedAt")
            return (
                -result["totalPoints"],
                atcoder_rank if atcoder_rank is not None else float("inf"),
                last_solved_at
                if atcoder_rank is None and last_solved_at is not None
                else float("inf"),
                participant["handle"].casefold(),
            )

        active.sort(key=ranking_key)

        category_points: dict[str, int] = {}
        for position, participant in enumerate(active):
            category_points[participant["handle"].casefold()] = (
                points[position] if position < len(points) else 0
            )

        active_handles = {
            participant["handle"].casefold() for participant in active
        }
        inactive = sorted(
            (
                participant
                for participant in members
                if participant["handle"].casefold() not in active_handles
            ),
            key=lambda participant: participant["handle"].casefold(),
        )
        ordered_members = active + inactive
        division_participants = []
        for participant in ordered_members:
            handle_key = participant["handle"].casefold()
            result = participant_results[handle_key]
            cup_points = category_points.get(handle_key, 0)
            if women_only:
                woman_cup_points[handle_key] = cup_points
            else:
                general_cup_points[handle_key] = cup_points

            division_participants.append(
                {
                    "username": participant["handle"],
                    "fullName": participant.get("fullName"),
                    "Institution": participant.get("Institution"),
                    "atcoderRank": result["atcoderRank"],
                    "totalPoints": result["totalPoints"],
                    "cupPoints": cup_points,
                    "solvedProblems": result["solvedProblems"],
                }
            )

        divisions.append(
            {
                "id": category_id,
                "participants": division_participants,
            }
        )

    return divisions, general_cup_points, woman_cup_points


def _build_division_eligibility(
    participants: list[dict[str, Any]],
    has_woman_field: bool,
) -> dict[str, dict[str, int | bool]]:
    eligibility = {}
    categories = [
        ("division-1", 1, False),
        ("division-2", 2, False),
    ]
    if has_woman_field:
        categories.extend(
            [
                ("division-1-women", 1, True),
                ("division-2-women", 2, True),
            ]
        )

    for category_id, division, women_only in categories:
        participant_count = sum(
            participant["division"] == division
            and (not women_only or participant.get("woman") is True)
            for participant in participants
        )
        eligibility[category_id] = {
            "participantCount": participant_count,
            "minimumParticipants": MINIMUM_DIVISION_PARTICIPANTS,
            "eligible": participant_count >= MINIMUM_DIVISION_PARTICIPANTS,
        }

    return eligibility


def _apply_video_submissions(
    participant_results: dict[str, dict[str, Any]],
    participants: list[dict[str, Any]],
    contest: ContestInfo,
    video_submissions: list[dict[str, Any]],
    season_slug: str,
    now: datetime,
    tournament_end_date: str | None,
) -> list[dict[str, Any]]:
    participants_by_handle = {
        participant["handle"].casefold(): participant for participant in participants
    }
    used_bonus_problems: set[tuple[str, str]] = set()
    published_videos = []
    publication_is_open = True
    if tournament_end_date is not None:
        end_date = datetime.fromisoformat(tournament_end_date.replace("Z", "+00:00"))
        publication_is_open = now <= end_date

    ordered_videos = sorted(
        video_submissions,
        key=lambda video: (video["submittedAt"], video["youtubeId"]),
    )
    for video in ordered_videos:
        if video["contestId"] != contest.contest_id or video["approved"] is not True:
            continue

        handle = video["handle"]
        handle_key = handle.casefold()
        participant = participants_by_handle.get(handle_key)
        result = participant_results.get(handle_key)
        if participant is None or result is None:
            continue

        solve = next(
            (
                problem
                for problem in result["solvedProblems"]
                if problem["problemId"] == video["problemId"]
            ),
            None,
        )
        if solve is None:
            continue

        bonus_key = (handle_key, solve["problemId"])
        bonus_percent = 0
        bonus_points = 0
        if bonus_key not in used_bonus_problems:
            bonus_percent = 25 if solve["upsolved"] else 10
            bonus_points = _calculate_upsolving_bonus(
                solve["officialScore"], bonus_percent
            )
            solve["videoBonus"] = bonus_points
            solve["videoBonusPercent"] = bonus_percent
            solve["videoBonusSubmissionDate"] = video["submittedAt"]
            solve["obtainedScore"] += bonus_points
            result["totalPoints"] += bonus_points
            used_bonus_problems.add(bonus_key)

        if not publication_is_open:
            continue

        contest_problem = next(
            (
                problem
                for problem in contest.problems
                if problem.problem_id == solve["problemId"]
            ),
            None,
        )
        if contest_problem is None:
            continue

        published_videos.append(
            {
                "id": (
                    f"{contest.contest_id}-{handle_key}-"
                    f"{solve['problemId']}-{video['youtubeId']}"
                ),
                "seasonSlug": season_slug,
                "handle": handle,
                "participantName": participant.get("fullName", handle),
                "division": participant["division"],
                "contestId": contest.contest_id,
                "contestName": contest.name,
                "contestUrl": contest.url,
                "problemId": solve["problemId"],
                "problemIndex": contest_problem.index,
                "problemName": solve["name"],
                "submissionLink": solve.get("submissionLink"),
                "problemUrl": (
                    f"https://atcoder.jp/contests/{contest.contest_id}"
                    f"/tasks/{solve['problemId']}"
                ),
                "youtubeId": video["youtubeId"],
                "youtubeUrl": video["youtubeUrl"],
                "submittedAt": video["submittedAt"],
                "publicationEndDate": tournament_end_date,
                "mode": "upsolving" if solve["upsolved"] else "contest",
                "bonusPercent": bonus_percent,
                "bonusPoints": bonus_points,
                "description": video.get("description"),
            }
        )

    return published_videos
