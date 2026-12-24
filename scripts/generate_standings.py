"""Generate Copa Takeuchi summary and detailed standings from AtCoder."""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Protocol

from atcoder_upsolving import (
    AcceptedSubmission,
    AtCoderClient,
    ContestInfo,
    ContestProblem,
    ProblemInfo,
)


SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
STAGE_ORDER = {"I": 1, "II": 2, "III": 3}
STAGE_PATTERN = re.compile(r"(?P<year>\d{4})_(?P<stage>I|II|III)")
UPSOLVING_GRACE_PERIOD = timedelta(days=7)
MINIMUM_DIVISION_PARTICIPANTS = 3


class AtCoderDataSource(Protocol):
    def get_contest(self, contest_id: str) -> ContestInfo: ...

    def get_problems(
        self, contest: ContestInfo
    ) -> tuple[ContestProblem, ...]: ...

    def get_problem(
        self, contest: ContestInfo, problem: ContestProblem
    ) -> ProblemInfo: ...

    def fetch_contest_results(
        self, contest_id: str
    ) -> list[dict[str, Any]]: ...

    def fetch_provisional_standings(
        self, contest_id: str
    ) -> list[dict[str, Any]]: ...

    def fetch_accepted_submissions(
        self, username: str, contest_id: str
    ) -> list[AcceptedSubmission]: ...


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


def _rank_value(value: object) -> int | None:
    if type(value) is int and value > 0:
        return value
    return None


def _score_from_standings(value: object) -> int | float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return 0

    score = value / 100
    return int(score) if score.is_integer() else score


def _problem_result(
    problem: ProblemInfo,
    obtained_score: int | float,
    upsolved: bool,
    epoch_second: int | None = None,
    submission_id: int | None = None,
    contest_id: str | None = None,
) -> dict[str, Any]:
    submission_date = (
        datetime.fromtimestamp(epoch_second, timezone.utc).isoformat()
        if epoch_second is not None
        else None
    )
    submission_link = (
        f"https://atcoder.jp/contests/{contest_id}/submissions/{submission_id}"
        if contest_id is not None and submission_id is not None
        else None
    )
    return {
        "problemId": problem.problem_id,
        "name": problem.name,
        "officialScore": problem.score,
        "obtainedScore": obtained_score,
        "upsolved": upsolved,
        "submissionDate": submission_date,
        "submissionLink": submission_link,
    }


def _calculate_upsolving_bonus(problem_score: int, bonus_percent: int) -> int:
    return (problem_score * bonus_percent + 50) // 100


def _build_provisional_results(
    client: AtCoderDataSource,
    contest: ContestInfo,
    participants: list[dict[str, Any]],
    upsolving_bonus: int,
    upsolving_cutoff: datetime | None,
    now: datetime,
) -> dict[str, dict[str, Any]]:
    standings = client.fetch_provisional_standings(contest.contest_id)
    problems = [
        client.get_problem(contest, problem)
        for problem in client.get_problems(contest)
    ]
    results = {
        participant["handle"].casefold(): {
            "atcoderRank": None,
            "totalPoints": 0,
            "active": False,
            "solvedProblems": [],
        }
        for participant in participants
    }

    for row in standings:
        handle = row.get("UserScreenName")
        if not isinstance(handle, str):
            continue
        participant_result = results.get(handle.casefold())
        if participant_result is None:
            continue

        participant_result["atcoderRank"] = _rank_value(row.get("Rank"))
        participant_result["active"] = True
        task_results = row.get("TaskResults")
        if not isinstance(task_results, dict):
            continue

        for problem in problems:
            task_result = task_results.get(problem.problem_id)
            if not isinstance(task_result, dict):
                continue
            obtained_score = _score_from_standings(task_result.get("Score"))
            if obtained_score <= 0:
                continue

            participant_result["solvedProblems"].append(
                _problem_result(problem, obtained_score, upsolved=False)
            )
            participant_result["totalPoints"] += obtained_score

    if now >= contest.end:
        contest_end = int(contest.end.timestamp())
        valid_upsolve_until = (
            min(int(upsolving_cutoff.timestamp()), int(now.timestamp()))
            if upsolving_cutoff is not None
            else int(now.timestamp())
        )
        problems_by_id = {problem.problem_id: problem for problem in problems}

        for participant in participants:
            handle = participant["handle"]
            result = results[handle.casefold()]
            solved_ids = {
                solved["problemId"] for solved in result["solvedProblems"]
            }
            first_upsolve_by_problem = {}
            for submission in client.fetch_accepted_submissions(
                handle,
                contest.contest_id,
            ):
                if not contest_end < submission.epoch_second <= valid_upsolve_until:
                    continue
                if submission.problem_id in solved_ids:
                    continue
                existing = first_upsolve_by_problem.get(submission.problem_id)
                if existing is None or submission.epoch_second < existing.epoch_second:
                    first_upsolve_by_problem[submission.problem_id] = submission

            for problem_id, submission in first_upsolve_by_problem.items():
                problem = problems_by_id.get(problem_id)
                if problem is None:
                    continue
                bonus = _calculate_upsolving_bonus(problem.score, upsolving_bonus)
                result["solvedProblems"].append(
                    _problem_result(
                        problem,
                        bonus,
                        upsolved=True,
                        epoch_second=submission.epoch_second,
                        submission_id=submission.submission_id,
                        contest_id=contest.contest_id,
                    )
                )
                result["totalPoints"] += bonus
                result["active"] = True

    return results


def _build_official_results(
    client: AtCoderDataSource,
    contest: ContestInfo,
    participants: list[dict[str, Any]],
    official_rows: list[dict[str, Any]],
    upsolving_bonus: int,
    upsolving_cutoff: datetime | None,
    now: datetime,
) -> dict[str, dict[str, Any]]:
    if contest.start is None or contest.end is None:
        raise ValueError(f"Contest dates are unavailable for {contest.contest_id}")

    problems = [
        client.get_problem(contest, problem)
        for problem in client.get_problems(contest)
    ]
    official_by_handle: dict[str, dict[str, Any]] = {}
    for row in official_rows:
        handle = row.get("UserScreenName")
        if isinstance(handle, str):
            official_by_handle[handle.casefold()] = row

    results: dict[str, dict[str, Any]] = {}
    contest_start = int(contest.start.timestamp())
    contest_end = int(contest.end.timestamp())
    valid_upsolve_until = (
        min(int(upsolving_cutoff.timestamp()), int(now.timestamp()))
        if upsolving_cutoff is not None
        else int(now.timestamp())
    )

    for participant in participants:
        handle = participant["handle"]
        official_row = official_by_handle.get(handle.casefold())
        result = {
            "atcoderRank": None,
            "totalPoints": 0,
            "active": False,
            "solvedProblems": [],
            "lastSolvedAt": None,
        }

        submissions = client.fetch_accepted_submissions(
            handle,
            contest.contest_id,
        )
        first_accepted_by_problem = {}
        for submission in submissions:
            existing = first_accepted_by_problem.get(submission.problem_id)
            if existing is None or submission.epoch_second < existing.epoch_second:
                first_accepted_by_problem[submission.problem_id] = submission

        for problem in problems:
            submission = first_accepted_by_problem.get(problem.problem_id)
            if submission is None:
                continue

            if contest_start <= submission.epoch_second <= contest_end:
                obtained_score = problem.score
                is_upsolve = False
                result["atcoderRank"] = (
                    _rank_value(official_row.get("Place"))
                    if official_row is not None
                    else None
                )
                result["active"] = True
            elif contest_end < submission.epoch_second <= valid_upsolve_until:
                obtained_score = _calculate_upsolving_bonus(
                    problem.score,
                    upsolving_bonus,
                )
                is_upsolve = True
                result["active"] = True
            else:
                continue

            result["solvedProblems"].append(
                _problem_result(
                    problem,
                    obtained_score,
                    upsolved=is_upsolve,
                    epoch_second=submission.epoch_second,
                    submission_id=submission.submission_id,
                    contest_id=contest.contest_id,
                )
            )
            result["totalPoints"] += obtained_score
            last_solved_at = result["lastSolvedAt"]
            if last_solved_at is None or submission.epoch_second > last_solved_at:
                result["lastSolvedAt"] = submission.epoch_second

        results[handle.casefold()] = result

    return results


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


def _write_json_if_changed(
    output_path: Path,
    content: Any,
    ignored_keys: frozenset[str] = frozenset(),
) -> bool:
    if output_path.is_file():
        try:
            with output_path.open(encoding="utf-8") as existing_file:
                existing_content = json.load(existing_file)
        except (json.JSONDecodeError, UnicodeDecodeError):
            existing_content = None
        else:
            comparable_existing = existing_content
            comparable_content = content
            if (
                ignored_keys
                and isinstance(existing_content, dict)
                and isinstance(content, dict)
            ):
                comparable_existing = {
                    key: value
                    for key, value in existing_content.items()
                    if key not in ignored_keys
                }
                comparable_content = {
                    key: value
                    for key, value in content.items()
                    if key not in ignored_keys
                }
            if comparable_existing == comparable_content:
                return False

    with output_path.open("w", encoding="utf-8") as output_file:
        json.dump(content, output_file, ensure_ascii=False, indent=2)
        output_file.write("\n")
    return True


def write_standings_outputs(
    summary: list[dict[str, Any]],
    detailed: dict[str, Any],
    stage_name: str,
    label: str | None,
    project_root: Path = PROJECT_ROOT,
) -> tuple[Path, Path]:
    output_name = (
        f"Season_{stage_name}_{label}.json"
        if label is not None
        else f"Season_{stage_name}.json"
    )
    summary_dir = project_root / "front" / "public" / "seasons"
    detailed_dir = project_root / "front" / "public" / "detailed-seasons"
    videos_dir = project_root / "front" / "public" / "video-data"
    legacy_videos_dir = project_root / "front" / "public" / "videos"
    summary_dir.mkdir(parents=True, exist_ok=True)
    detailed_dir.mkdir(parents=True, exist_ok=True)
    videos_dir.mkdir(parents=True, exist_ok=True)

    summary_path = summary_dir / output_name
    detailed_path = detailed_dir / output_name
    videos_path = videos_dir / output_name
    for output_path, content in (
        (summary_path, summary),
        (detailed_path, detailed),
    ):
        ignored_keys = (
            frozenset({"generatedAt"})
            if output_path == detailed_path
            else frozenset()
        )
        _write_json_if_changed(output_path, content, ignored_keys)

    season_files = sorted(path.name for path in summary_dir.glob("Season_*.json"))
    index_path = summary_dir / "index.json"
    _write_json_if_changed(index_path, season_files)

    _write_json_if_changed(videos_path, detailed.get("videos", []))
    video_files = sorted(path.name for path in videos_dir.glob("Season_*.json"))
    _write_json_if_changed(videos_dir / "index.json", video_files)

    if legacy_videos_dir.exists():
        legacy_outputs = [
            legacy_videos_dir / "index.json",
            *legacy_videos_dir.glob("Season_*.json"),
        ]
        for legacy_output in legacy_outputs:
            if legacy_output.is_file():
                legacy_output.unlink()
        if not any(legacy_videos_dir.iterdir()):
            legacy_videos_dir.rmdir()

    return summary_path, detailed_path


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
