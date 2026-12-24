from __future__ import annotations

import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from atcoder_upsolving import AcceptedSubmission, ContestInfo, ContestProblem, ProblemInfo


UTC = timezone.utc

CONTEST_START = datetime(2026, 12, 1, 10, 0, tzinfo=UTC)

CONTEST_END = datetime(2026, 12, 1, 11, 0, tzinfo=UTC)

CONTEST = ContestInfo(
    contest_id="abc999",
    name="AtCoder Beginner Contest 999",
    start=CONTEST_START,
    end=CONTEST_END,
    url="https://atcoder.jp/contests/abc999",
    problems=(
        ContestProblem("abc999_a", "A"),
        ContestProblem("abc999_b", "B"),
        ContestProblem("abc999_c", "C"),
    ),
)

PROBLEMS = {
    "abc999_a": ProblemInfo("abc999_a", "A", "Alpha", 100),
    "abc999_b": ProblemInfo("abc999_b", "B", "Beta", 200),
    "abc999_c": ProblemInfo("abc999_c", "C", "Gamma", 53),
}

PARTICIPANTS = [
    {"handle": "Alice", "division": 1, "woman": True},
    {"handle": "Betty", "division": 1},
    {"handle": "Carol", "division": 1},
    {"handle": "Diana", "division": 2, "woman": True},
    {"handle": "Evan", "division": 2},
    {"handle": "Fiona", "division": 2},
]


class FakeAtCoderClient:
    def __init__(
        self,
        official_rows: list[dict[str, Any]] | None = None,
        provisional_rows: list[dict[str, Any]] | None = None,
        submissions: dict[str, list[AcceptedSubmission]] | None = None,
        contest: ContestInfo = CONTEST,
        contests: dict[str, ContestInfo] | None = None,
    ) -> None:
        self.official_rows = official_rows or []
        self.provisional_rows = provisional_rows or []
        self.submissions = submissions or {}
        self.contest = contest
        self.contests = contests or {}
        self.calls = []

    def get_contest(self, contest_id: str) -> ContestInfo:
        self.calls.append(("get_contest", contest_id))
        return self.contests.get(contest_id, self.contest)

    def get_problems(self, contest: ContestInfo) -> tuple[ContestProblem, ...]:
        return contest.problems

    def get_problem(
        self, contest: ContestInfo, problem: ContestProblem
    ) -> ProblemInfo:
        self.calls.append(
            ("get_problem", contest.contest_id, problem.problem_id)
        )
        return PROBLEMS[problem.problem_id]

    def fetch_contest_results(self, contest_id: str) -> list[dict[str, Any]]:
        self.calls.append(("official", contest_id))
        return self.official_rows

    def fetch_provisional_standings(
        self, contest_id: str
    ) -> list[dict[str, Any]]:
        self.calls.append(("provisional", contest_id))
        return self.provisional_rows

    def fetch_accepted_submissions(
        self, username: str, contest_id: str
    ) -> list[AcceptedSubmission]:
        self.calls.append(("submissions", username, contest_id))
        return self.submissions.get(username.casefold(), [])


class StandingsTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.data_path = Path(self.temp_dir.name) / "data.json"
        self.data_path.write_text(
            json.dumps(
                {
                    "contests": ["abc999"],
                    "upsolvingBonus": 20,
                    "points": [25, 20, 17],
                    "participants": PARTICIPANTS,
                }
            ),
            encoding="utf-8",
        )

    def tearDown(self):
        self.temp_dir.cleanup()
