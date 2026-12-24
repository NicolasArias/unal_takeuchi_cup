from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Protocol

from .atcoder_models import AcceptedSubmission, ContestInfo, ContestProblem, ProblemInfo

__all__ = [
    "AtCoderDataSource",
    "_build_official_results",
    "_build_provisional_results",
    "_calculate_upsolving_bonus",
]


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
