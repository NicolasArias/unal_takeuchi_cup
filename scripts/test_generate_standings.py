from contextlib import redirect_stderr
from io import StringIO
import json
import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from unittest.mock import patch

import requests
from bs4 import BeautifulSoup

import atcoder_upsolving
from atcoder_upsolving import (
    AcceptedSubmission,
    AtCoderClient,
    ContestInfo,
    ContestProblem,
    ProblemInfo,
    load_cookie,
    parse_submission_row,
    parse_timestamp,
)
from generate_standings import _calculate_upsolving_bonus, build_standings
from generate_standings import load_data
from generate_standings import write_standings_outputs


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


class GenerateStandingsTests(unittest.TestCase):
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

    def test_upsolving_bonus_rounds_half_up(self):
        self.assertEqual(_calculate_upsolving_bonus(450, 25), 113)

    def test_running_contest_window_is_loaded_and_validated(self):
        self.assertEqual(load_data(self.data_path)[6], 0)
        data = json.loads(self.data_path.read_text(encoding="utf-8"))
        data["runningContestProcessWindowInMinutes"] = 180
        self.data_path.write_text(json.dumps(data), encoding="utf-8")
        self.assertEqual(load_data(self.data_path)[6], 180)

        for invalid_window in (-1, True, 1.5):
            data["runningContestProcessWindowInMinutes"] = invalid_window
            self.data_path.write_text(json.dumps(data), encoding="utf-8")
            with self.subTest(value=invalid_window):
                with self.assertRaisesRegex(
                    ValueError,
                    "runningContestProcessWindowInMinutes",
                ):
                    load_data(self.data_path)

    def test_active_contest_window_preserves_other_stages_and_processes_only_one(self):
        data = json.loads(self.data_path.read_text(encoding="utf-8"))
        data["contests"] = ["abc998", "abc999", "abc1000"]
        data["runningContestProcessWindowInMinutes"] = 180
        self.data_path.write_text(json.dumps(data), encoding="utf-8")

        previous_contest = ContestInfo(
            contest_id="abc998",
            name="Previous contest",
            start=datetime(2026, 11, 30, 10, tzinfo=UTC),
            end=datetime(2026, 11, 30, 11, tzinfo=UTC),
            url="https://atcoder.jp/contests/abc998",
            problems=(),
        )
        future_contest = ContestInfo(
            contest_id="abc1000",
            name="Future contest",
            start=datetime(2026, 12, 5, 10, tzinfo=UTC),
            end=datetime(2026, 12, 5, 11, tzinfo=UTC),
            url="https://atcoder.jp/contests/abc1000",
            problems=(),
        )

        def cached_stage(contest, status, cup_points):
            divisions = []
            for division_number in (1, 2):
                divisions.append(
                    {
                        "id": f"division-{division_number}",
                        "participants": [
                            {
                                "username": participant["handle"],
                                "cupPoints": cup_points
                                if participant["handle"] == "Alice"
                                else 0,
                            }
                            for participant in PARTICIPANTS
                            if participant["division"] == division_number
                        ],
                    }
                )
            return {
                "id": contest.contest_id,
                "name": contest.name,
                "startDate": contest.start.isoformat(),
                "endDate": contest.end.isoformat(),
                "url": contest.url,
                "status": status,
                "problems": [],
                "divisions": divisions,
            }

        previous_stage = cached_stage(previous_contest, "official", 7)
        cached_running_stage = cached_stage(CONTEST, "upcoming", 0)
        future_stage = cached_stage(future_contest, "upcoming", 0)
        old_current_video = {
            "id": "old-current-video",
            "contestId": "abc999",
            "submittedAt": "2026-12-01T10:00:00+00:00",
        }
        previous_video = {
            "id": "previous-video",
            "contestId": "abc998",
            "submittedAt": "2026-11-30T10:00:00+00:00",
        }
        previous_detailed = {
            "generatedAt": "2026-12-01T09:00:00+00:00",
            "cupPointsByRank": [25, 20, 17],
            "videos": [old_current_video, previous_video],
            "stages": [previous_stage, cached_running_stage, future_stage],
        }
        client = FakeAtCoderClient(
            provisional_rows=[
                {
                    "UserScreenName": "Alice",
                    "Rank": 1,
                    "TaskResults": {"abc999_a": {"Score": 10000}},
                },
            ],
        )

        summary, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=CONTEST_END + timedelta(minutes=180),
            previous_detailed=previous_detailed,
        )

        self.assertEqual(
            [call for call in client.calls if call[0] == "get_contest"],
            [("get_contest", "abc999")],
        )
        self.assertTrue(
            all(
                call[2 if call[0] == "submissions" else 1] == "abc999"
                for call in client.calls
                if call[0] in ("official", "provisional", "submissions", "get_problem")
            )
        )
        self.assertEqual(detailed["stages"][0], previous_stage)
        self.assertEqual(detailed["stages"][2], future_stage)
        self.assertEqual(detailed["stages"][1]["status"], "provisional")
        self.assertEqual(detailed["videos"], [previous_video])
        alice = next(row for row in summary if row["username"] == "Alice")
        self.assertEqual(alice["stages"], [7, 25])
        self.assertEqual(alice["totalPoints"], 32)

        late_client = FakeAtCoderClient(
            contests={
                "abc998": previous_contest,
                "abc999": CONTEST,
                "abc1000": future_contest,
            },
        )
        build_standings(
            self.data_path,
            client=late_client,
            now=CONTEST_END + timedelta(minutes=180, seconds=1),
            previous_detailed=previous_detailed,
        )
        self.assertEqual(
            {call[1] for call in late_client.calls if call[0] == "get_contest"},
            {"abc998", "abc999", "abc1000"},
        )

    def test_approved_videos_add_performance_bonus_and_publish_video_metadata(self):
        data = json.loads(self.data_path.read_text(encoding="utf-8"))
        data["upsolvingBonus"] = 25
        data["endDate"] = "2026-12-20T23:59:00-05:00"
        data["videos"] = [
            {
                "handle": "Alice",
                "contestId": "abc999",
                "problemId": "abc999_a",
                "youtubeId": "abcdefghijk",
                "youtubeUrl": "https://youtu.be/abcdefghijk",
                "submittedAt": "2026-12-02T10:00:00-05:00",
                "approved": True,
            },
            {
                "handle": "Betty",
                "contestId": "abc999",
                "problemId": "abc999_b",
                "youtubeId": "lmnopqrstuv",
                "youtubeUrl": "https://youtu.be/lmnopqrstuv",
                "submittedAt": "2026-12-03T10:00:00-05:00",
                "approved": True,
            },
            {
                "handle": "Carol",
                "contestId": "abc999",
                "problemId": "abc999_a",
                "youtubeId": "wxyzABCDEFG",
                "youtubeUrl": "https://youtu.be/wxyzABCDEFG",
                "submittedAt": "2026-12-04T10:00:00-05:00",
                "approved": False,
            },
        ]
        self.data_path.write_text(json.dumps(data), encoding="utf-8")
        end_timestamp = int(CONTEST_END.timestamp())
        client = FakeAtCoderClient(
            official_rows=[
                {"UserScreenName": "Alice", "Place": 1},
                {"UserScreenName": "Betty", "Place": 2},
            ],
            submissions={
                "alice": [
                    AcceptedSubmission(
                        1, "Alice", "abc999_a", int(CONTEST_START.timestamp()) + 10
                    )
                ],
                "betty": [
                    AcceptedSubmission(
                        2, "Betty", "abc999_b", end_timestamp + 60
                    )
                ],
            },
        )

        _, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime(2026, 12, 6, tzinfo=UTC),
        )

        division = detailed["stages"][0]["divisions"][0]["participants"]
        alice = next(row for row in division if row["username"] == "Alice")
        betty = next(row for row in division if row["username"] == "Betty")
        self.assertEqual(alice["totalPoints"], 110)
        self.assertEqual(alice["solvedProblems"][0]["videoBonus"], 10)
        self.assertEqual(alice["solvedProblems"][0]["videoBonusPercent"], 10)
        self.assertEqual(
            alice["solvedProblems"][0]["videoBonusSubmissionDate"],
            "2026-12-02T10:00:00-05:00",
        )
        self.assertEqual(betty["totalPoints"], 100)
        self.assertEqual(betty["solvedProblems"][0]["videoBonus"], 50)
        self.assertEqual(betty["solvedProblems"][0]["videoBonusPercent"], 25)
        self.assertEqual(
            [(video["handle"], video["bonusPercent"]) for video in detailed["videos"]],
            [("Betty", 25), ("Alice", 10)],
        )
        videos_by_handle = {
            video["handle"]: video for video in detailed["videos"]
        }
        self.assertEqual(
            videos_by_handle["Alice"]["submissionLink"],
            "https://atcoder.jp/contests/abc999/submissions/1",
        )

        _, archived_details, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime(2026, 12, 22, tzinfo=UTC),
        )
        archived_alice = next(
            row
            for division_row in archived_details["stages"][0]["divisions"]
            for row in division_row["participants"]
            if row["username"] == "Alice"
        )
        self.assertEqual(archived_details["videos"], [])
        self.assertEqual(archived_alice["totalPoints"], 110)

    def test_season_configuration_and_detailed_output_include_bonus_rate(self):
        data = json.loads(self.data_path.read_text(encoding="utf-8"))
        data["upsolvingBonus"] = 25
        data["endDate"] = "2027-02-14T23:59:00-05:00"
        self.data_path.write_text(json.dumps(data), encoding="utf-8")
        _, _, _, _, upsolving_bonus, _, _ = load_data(self.data_path)

        _, detailed, _ = build_standings(
            self.data_path,
            client=FakeAtCoderClient(),
            now=CONTEST_START - timedelta(minutes=1),
        )

        self.assertEqual(upsolving_bonus, 25)
        self.assertEqual(detailed["upsolvingBonus"], 25)
        self.assertEqual(
            detailed["tournamentEndDate"],
            "2027-02-14T23:59:00-05:00",
        )

    def test_end_date_must_include_a_timezone(self):
        data = json.loads(self.data_path.read_text(encoding="utf-8"))
        data["endDate"] = "2027-02-14T23:59:00"
        self.data_path.write_text(json.dumps(data), encoding="utf-8")

        with self.assertRaisesRegex(ValueError, "timezone-aware ISO 8601"):
            load_data(self.data_path)

    def test_divisions_need_three_registrations_independently(self):
        data = json.loads(self.data_path.read_text(encoding="utf-8"))
        data["participants"] = [
            {"handle": "Alice", "division": 1, "woman": True},
            {"handle": "Betty", "division": 1, "woman": True},
            {"handle": "Carol", "division": 1, "woman": True},
            {"handle": "Diana", "division": 2, "woman": True},
            {"handle": "Evan", "division": 2},
        ]
        self.data_path.write_text(json.dumps(data), encoding="utf-8")

        summary, detailed, _ = build_standings(
            self.data_path,
            client=FakeAtCoderClient(),
            now=CONTEST_START - timedelta(minutes=1),
        )

        self.assertEqual(
            [division["id"] for division in detailed["stages"][0]["divisions"]],
            ["division-1", "division-1-women"],
        )
        self.assertEqual(
            {row["username"] for row in summary},
            {"Alice", "Betty", "Carol"},
        )
        self.assertEqual(
            detailed["divisionEligibility"],
            {
                "division-1": {
                    "participantCount": 3,
                    "minimumParticipants": 3,
                    "eligible": True,
                },
                "division-2": {
                    "participantCount": 2,
                    "minimumParticipants": 3,
                    "eligible": False,
                },
                "division-1-women": {
                    "participantCount": 3,
                    "minimumParticipants": 3,
                    "eligible": True,
                },
                "division-2-women": {
                    "participantCount": 1,
                    "minimumParticipants": 3,
                    "eligible": False,
                },
            },
        )

    def test_cookie_loader_prefers_environment_then_reads_env_file(self):
        env_path = Path(self.temp_dir.name) / ".env"
        env_path.write_text(
            'OTHER=value\nATCODER_COOKIE="from-file"\n',
            encoding="utf-8",
        )

        with patch.object(atcoder_upsolving, "ENV_PATH", env_path):
            with patch.dict(os.environ, {"ATCODER_COOKIE": "from-environment"}, clear=True):
                self.assertEqual(load_cookie(), "from-environment")
            with patch.dict(os.environ, {}, clear=True):
                self.assertEqual(load_cookie(), "from-file")

    def test_submission_parser_keeps_accepted_id_user_problem_and_timestamp(self):
        soup = BeautifulSoup(
            """
            <table><tbody><tr>
              <td><time datetime="2026-12-01T10:10:00+09:00">time</time></td>
              <td><a href="/contests/abc999/tasks/abc999_a">A</a></td>
              <td><a href="/users/Alice">Alice</a></td>
              <td>AC</td>
              <td><a href="/contests/abc999/submissions/123">123</a></td>
            </tr></tbody></table>
            """,
            "html.parser",
        )

        submission = parse_submission_row(soup.find("tr"))

        assert submission is not None
        self.assertEqual(
            submission,
            AcceptedSubmission(
                123,
                "Alice",
                "abc999_a",
                int(datetime(2026, 12, 1, 1, 10, tzinfo=UTC).timestamp()),
            ),
        )
        self.assertEqual(
            parse_timestamp("2026-12-01 10:10:00+0900"),
            submission.epoch_second,
        )

    def test_no_submission_table_means_no_accepted_submissions(self):
        client = AtCoderClient(cookie="test-cookie")
        response = requests.Response()
        response.status_code = 200
        response.url = (
            "https://atcoder.jp/contests/abc999/submissions"
            "?f.User=NoSubmissions&f.Status=AC"
        )
        response._content = b"<html><body>No submissions found.</body></html>"

        with patch.object(client, "_request_get", return_value=response) as request:
            self.assertEqual(
                client.fetch_accepted_submissions("NoSubmissions", "abc999"),
                [],
            )
            self.assertEqual(
                client.fetch_accepted_submissions("NoSubmissions", "abc999"),
                [],
            )

        request.assert_called_once()

    def test_upsolved_scores_reorder_standings_and_points(self):
        end_timestamp = int(CONTEST_END.timestamp())
        client = FakeAtCoderClient(
            official_rows=[
                {"UserScreenName": "Alice", "Place": 3},
                {"UserScreenName": "Betty", "Place": 1},
                {"UserScreenName": "Carol", "Place": 2},
                {"UserScreenName": "Diana", "Place": 5},
                {"UserScreenName": "Evan", "Place": 4},
            ],
            submissions={
                "alice": [
                    AcceptedSubmission(101, "Alice", "abc999_a", end_timestamp - 60),
                    AcceptedSubmission(102, "Alice", "abc999_b", end_timestamp + 86400),
                ],
                "betty": [
                    AcceptedSubmission(201, "Betty", "abc999_a", end_timestamp - 120),
                ],
                "carol": [
                    AcceptedSubmission(301, "Carol", "abc999_a", end_timestamp - 180),
                ],
                "diana": [
                    AcceptedSubmission(401, "Diana", "abc999_c", end_timestamp + 172800),
                ],
            },
        )

        summary, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime(2026, 12, 6, tzinfo=UTC),
        )

        stage = detailed["stages"][0]
        self.assertEqual(detailed["cupPointsByRank"], [25, 20, 17])
        self.assertEqual(detailed["generatedAt"], "2026-12-06T00:00:00+00:00")
        self.assertEqual(
            detailed["upsolvingCutoff"],
            "2026-12-08T11:00:00+00:00",
        )
        self.assertEqual(stage["status"], "official")
        self.assertEqual(
            stage["problems"],
            [
                {
                    "id": "abc999_a",
                    "index": "A",
                    "name": "Alpha",
                    "officialScore": 100,
                },
                {
                    "id": "abc999_b",
                    "index": "B",
                    "name": "Beta",
                    "officialScore": 200,
                },
                {
                    "id": "abc999_c",
                    "index": "C",
                    "name": "Gamma",
                    "officialScore": 53,
                },
            ],
        )
        self.assertEqual(
            [division["id"] for division in stage["divisions"]],
            [
                "division-1",
                "division-2",
            ],
        )
        division_one = stage["divisions"][0]["participants"]
        self.assertEqual(
            [row["username"] for row in division_one[:3]],
            ["Alice", "Betty", "Carol"],
        )
        self.assertEqual(
            [row["cupPoints"] for row in division_one[:3]],
            [25, 20, 17],
        )
        self.assertEqual(division_one[0]["totalPoints"], 140)
        self.assertEqual(division_one[0]["atcoderRank"], 3)
        self.assertEqual(
            division_one[0]["solvedProblems"][1],
            {
                "problemId": "abc999_b",
                "name": "Beta",
                "officialScore": 200,
                "obtainedScore": 40,
                "upsolved": True,
                "submissionDate": "2026-12-02T11:00:00+00:00",
                "submissionLink": (
                    "https://atcoder.jp/contests/abc999/submissions/102"
                ),
            },
        )

        division_two = stage["divisions"][1]["participants"]
        self.assertEqual(division_two[0]["username"], "Diana")
        self.assertIsNone(division_two[0]["atcoderRank"])
        self.assertEqual(division_two[0]["cupPoints"], 25)
        self.assertEqual(division_two[0]["totalPoints"], 11)
        self.assertEqual(
            division_two[0]["solvedProblems"][0]["obtainedScore"],
            11,
        )
        evan = next(row for row in division_two if row["username"] == "Evan")
        self.assertIsNone(evan["atcoderRank"])
        self.assertEqual(evan["totalPoints"], 0)
        self.assertEqual(evan["cupPoints"], 0)
        self.assertEqual(division_two[-1]["username"], "Fiona")
        self.assertEqual(division_two[-1]["cupPoints"], 0)
        self.assertEqual(summary[0]["username"], "Alice")
        self.assertEqual(summary[0]["stages"], [25])
        self.assertEqual(summary[0]["woman_stages"], [0])

    def test_upsolved_tie_without_official_rank_uses_last_first_ac_time(self):
        end_timestamp = int(CONTEST_END.timestamp())
        alice_last_solve = end_timestamp + 3 * 24 * 60 * 60
        betty_last_solve = end_timestamp + 2 * 24 * 60 * 60
        client = FakeAtCoderClient(
            official_rows=[{"UserScreenName": "Carol", "Place": 1}],
            submissions={
                "alice": [
                    AcceptedSubmission(
                        101,
                        "Alice",
                        "abc999_a",
                        end_timestamp + 86400,
                    ),
                    AcceptedSubmission(102, "Alice", "abc999_b", alice_last_solve),
                    AcceptedSubmission(
                        103,
                        "Alice",
                        "abc999_b",
                        end_timestamp + 4 * 24 * 60 * 60,
                    ),
                ],
                "betty": [
                    AcceptedSubmission(
                        201,
                        "Betty",
                        "abc999_a",
                        end_timestamp + 36 * 60 * 60,
                    ),
                    AcceptedSubmission(202, "Betty", "abc999_b", betty_last_solve),
                ],
            },
        )

        _, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime(2026, 12, 6, tzinfo=UTC),
        )

        division_one = detailed["stages"][0]["divisions"][0]["participants"]
        self.assertEqual(
            [participant["username"] for participant in division_one[:2]],
            ["Betty", "Alice"],
        )
        self.assertTrue(
            all(
                participant["atcoderRank"] is None
                for participant in division_one[:2]
            )
        )
        self.assertEqual(
            [participant["cupPoints"] for participant in division_one[:2]],
            [25, 20],
        )
        self.assertEqual(
            division_one[1]["solvedProblems"][1]["submissionDate"],
            datetime.fromtimestamp(alice_last_solve, UTC).isoformat(),
        )

    def test_running_contest_uses_provisional_standings_without_scanning(self):
        client = FakeAtCoderClient(
            provisional_rows=[
                {
                    "UserScreenName": "Alice",
                    "Rank": 7,
                    "TaskResults": {
                        "abc999_a": {"Score": 10000},
                    },
                },
            ],
        )

        _, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime(2026, 12, 1, 10, 30, tzinfo=UTC),
        )

        stage = detailed["stages"][0]
        alice = stage["divisions"][0]["participants"][0]
        self.assertEqual(stage["status"], "provisional")
        self.assertEqual(alice["atcoderRank"], 7)
        self.assertEqual(alice["totalPoints"], 100)
        self.assertIsNone(alice["solvedProblems"][0]["submissionDate"])
        self.assertIn(("provisional", "abc999"), client.calls)
        self.assertFalse(any(call[0] == "official" for call in client.calls))
        self.assertFalse(any(call[0] == "submissions" for call in client.calls))

    def test_finished_contest_falls_back_to_provisional_when_official_missing(self):
        end_timestamp = int(CONTEST_END.timestamp())
        client = FakeAtCoderClient(
            provisional_rows=[
                {
                    "UserScreenName": "Alice",
                    "Rank": 2,
                    "TaskResults": {
                        "abc999_a": {"Score": 10000},
                    },
                },
            ],
            submissions={
                "alice": [
                    AcceptedSubmission(
                        102,
                        "Alice",
                        "abc999_b",
                        end_timestamp + 600,
                    ),
                ],
            },
        )

        _, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=CONTEST_END + timedelta(hours=1),
        )

        stage = detailed["stages"][0]
        self.assertEqual(stage["status"], "provisional")
        self.assertIn(("official", "abc999"), client.calls)
        self.assertIn(("provisional", "abc999"), client.calls)
        alice = stage["divisions"][0]["participants"][0]
        self.assertEqual(alice["username"], "Alice")
        self.assertEqual(alice["totalPoints"], 140)
        self.assertEqual(
            alice["solvedProblems"][1],
            {
                "problemId": "abc999_b",
                "name": "Beta",
                "officialScore": 200,
                "obtainedScore": 40,
                "upsolved": True,
                "submissionDate": datetime.fromtimestamp(
                    end_timestamp + 600,
                    UTC,
                ).isoformat(),
                "submissionLink": (
                    "https://atcoder.jp/contests/abc999/submissions/102"
                ),
            },
        )
        self.assertIn(("submissions", "Alice", "abc999"), client.calls)

    def test_future_contest_is_listed_without_fetching_standings_or_submissions(self):
        client = FakeAtCoderClient()

        _, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=CONTEST_START - timedelta(minutes=1),
        )

        self.assertEqual(detailed["stages"][0]["status"], "upcoming")
        self.assertEqual(
            detailed["stages"][0]["name"],
            "AtCoder Beginner Contest 999",
        )
        self.assertFalse(
            any(call[0] in ("official", "provisional", "submissions") for call in client.calls)
        )

    def test_unannounced_contest_is_listed_without_being_processed(self):
        contest = ContestInfo(
            contest_id="abc496",
            name="abc496",
            start=None,
            end=None,
            url="https://atcoder.jp/contests/abc496",
            problems=(),
        )
        client = FakeAtCoderClient(contest=contest)

        summary, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime(2026, 12, 1, tzinfo=UTC),
        )

        self.assertEqual(detailed["stages"][0]["status"], "unannounced")
        self.assertIsNone(detailed["upsolvingCutoff"])
        self.assertIsNone(detailed["stages"][0]["startDate"])
        self.assertEqual(summary[0]["stages"], [])
        self.assertFalse(
            any(call[0] in ("official", "provisional", "submissions") for call in client.calls)
        )

    def test_upsolves_after_grace_period_do_not_change_score(self):
        end_timestamp = int(CONTEST_END.timestamp())
        cutoff_timestamp = end_timestamp + 7 * 24 * 60 * 60
        client = FakeAtCoderClient(
            official_rows=[{"UserScreenName": "Diana", "Place": 1}],
            submissions={
                "diana": [
                    AcceptedSubmission(
                        401,
                        "Diana",
                        "abc999_c",
                        cutoff_timestamp + 1,
                    ),
                ],
            },
        )

        _, detailed, _ = build_standings(
            self.data_path,
            client=client,
            now=datetime.fromtimestamp(cutoff_timestamp + 60, UTC),
        )

        division_two = detailed["stages"][0]["divisions"][1]["participants"]
        diana = next(row for row in division_two if row["username"] == "Diana")
        self.assertFalse(diana["solvedProblems"])
        self.assertIsNone(diana["atcoderRank"])
        self.assertEqual(diana["totalPoints"], 0)
        self.assertEqual(diana["cupPoints"], 0)

    def test_missing_official_results_404_is_reported_as_unavailable(self):
        client = AtCoderClient(cookie="test-cookie")
        response = requests.Response()
        response.status_code = 404
        http_error = requests.HTTPError(response=response)

        with patch.object(client, "_get_json", side_effect=http_error):
            self.assertEqual(client.fetch_contest_results("abc999"), [])

    def test_contest_metadata_falls_back_to_atcoder_page(self):
        client = AtCoderClient(cookie="test-cookie")
        response = type(
            "Response",
            (),
            {
                "text": """
                    <a class="contest-title">AtCoder Beginner Contest 489</a>
                    <small class="contest-duration">
                      <time class="fixtime fixtime-full">2026-12-20 21:00:00+0900</time>
                      <time class="fixtime fixtime-full">2026-12-20 22:40:00+0900</time>
                    </small>
                """
            },
        )()

        with patch.object(client, "_load_resources"):
            with patch.object(client, "_request_get", return_value=response):
                contest = client.get_contest("abc489")

        self.assertEqual(contest.name, "AtCoder Beginner Contest 489")
        self.assertEqual(
            contest.start,
            datetime(2026, 12, 20, 12, 0, tzinfo=UTC),
        )
        self.assertEqual(
            contest.end,
            datetime(2026, 12, 20, 13, 40, tzinfo=UTC),
        )
        self.assertFalse(contest.problems)

    def test_unknown_future_contest_is_kept_as_unannounced(self):
        client = AtCoderClient(cookie="test-cookie")
        response = requests.Response()
        response.status_code = 404
        http_error = requests.HTTPError(response=response)

        with patch.object(client, "_load_resources"):
            with patch.object(client, "_request_get", side_effect=http_error):
                with redirect_stderr(StringIO()):
                    contest = client.get_contest("abc496")

        self.assertEqual(contest.name, "abc496")
        self.assertIsNone(contest.start)
        self.assertIsNone(contest.end)

    def test_problem_list_is_loaded_from_atcoder_only_after_contest_starts(self):
        client = AtCoderClient(cookie="test-cookie")
        contest = ContestInfo(
            contest_id="abc999",
            name="AtCoder Beginner Contest 999",
            start=CONTEST_START,
            end=CONTEST_END,
            url="https://atcoder.jp/contests/abc999",
            problems=(),
        )
        response = type(
            "Response",
            (),
            {
                "text": """
                    <a href="/contests/abc999/tasks/abc999_a">A - Alpha</a>
                    <a href="/contests/abc999/tasks/abc999_b">B - Beta</a>
                """
            },
        )()

        with patch.object(client, "_request_get", return_value=response) as request:
            problems = client.get_problems(contest)

        self.assertEqual(
            problems,
            (
                ContestProblem("abc999_a", "A"),
                ContestProblem("abc999_b", "B"),
            ),
        )
        request.assert_called_once()

        future_start = datetime.now(timezone.utc) + timedelta(days=1)
        future = ContestInfo(
            contest_id="abc998",
            name="abc998",
            start=future_start,
            end=future_start + timedelta(hours=1),
            url="https://atcoder.jp/contests/abc998",
            problems=(),
        )
        with patch.object(client, "_request_get") as request:
            self.assertEqual(client.get_problems(future), ())
        request.assert_not_called()

    def test_summary_and_detailed_outputs_share_season_filename(self):
        summary, detailed, _ = build_standings(
            self.data_path,
            client=FakeAtCoderClient(),
            now=CONTEST_START - timedelta(minutes=1),
        )

        with tempfile.TemporaryDirectory() as output_dir:
            legacy_videos_dir = (
                Path(output_dir) / "front" / "public" / "videos"
            )
            legacy_videos_dir.mkdir(parents=True)
            (legacy_videos_dir / "index.json").write_text(
                "[]",
                encoding="utf-8",
            )
            (legacy_videos_dir / "Season_old.json").write_text(
                "[]",
                encoding="utf-8",
            )
            summary_path, detailed_path = write_standings_outputs(
                summary,
                detailed,
                "2026_II",
                "winter",
                project_root=Path(output_dir),
            )

            self.assertEqual(summary_path.name, "Season_2026_II_winter.json")
            self.assertEqual(detailed_path.name, summary_path.name)
            self.assertEqual(
                json.loads(summary_path.read_text(encoding="utf-8")),
                summary,
            )
            self.assertEqual(
                json.loads(detailed_path.read_text(encoding="utf-8")),
                detailed,
            )
            self.assertEqual(
                json.loads(
                    (summary_path.parent / "index.json").read_text(
                        encoding="utf-8"
                    )
                ),
                ["Season_2026_II_winter.json"],
            )
            video_data_dir = summary_path.parent.parent / "video-data"
            self.assertEqual(
                json.loads((video_data_dir / "index.json").read_text(
                    encoding="utf-8"
                )),
                ["Season_2026_II_winter.json"],
            )
            self.assertEqual(
                json.loads(
                    (video_data_dir / "Season_2026_II_winter.json").read_text(
                        encoding="utf-8"
                    )
                ),
                detailed.get("videos", []),
            )
            self.assertFalse((legacy_videos_dir / "index.json").exists())
            self.assertFalse((legacy_videos_dir / "Season_old.json").exists())
            self.assertFalse(legacy_videos_dir.exists())

    def test_unchanged_outputs_are_not_rewritten_for_generated_at_changes(self):
        summary = [{"username": "Alice", "totalPoints": 25}]
        detailed = {
            "generatedAt": "2026-12-01T00:00:00+00:00",
            "upsolvingCutoff": None,
            "stages": [],
        }

        with tempfile.TemporaryDirectory() as output_dir:
            summary_path, detailed_path = write_standings_outputs(
                summary,
                detailed,
                "2026_II",
                "winter",
                project_root=Path(output_dir),
            )
            index_path = summary_path.parent / "index.json"
            output_paths = (summary_path, detailed_path, index_path)
            fixed_mtime_ns = 1_600_000_000_000_000_000
            for index, path in enumerate(output_paths):
                mtime_ns = fixed_mtime_ns + index
                os.utime(path, ns=(mtime_ns, mtime_ns))
            original_mtimes = {
                path: path.stat().st_mtime_ns for path in output_paths
            }
            updated_detailed = {
                **detailed,
                "generatedAt": "2026-12-01T00:05:00+00:00",
            }

            write_standings_outputs(
                summary,
                updated_detailed,
                "2026_II",
                "winter",
                project_root=Path(output_dir),
            )

            self.assertEqual(
                {path: path.stat().st_mtime_ns for path in output_paths},
                original_mtimes,
            )
            self.assertEqual(
                json.loads(detailed_path.read_text(encoding="utf-8"))["generatedAt"],
                detailed["generatedAt"],
            )

            changed_detailed = {
                **updated_detailed,
                "stages": [{"id": "abc999"}],
            }
            write_standings_outputs(
                summary,
                changed_detailed,
                "2026_II",
                "winter",
                project_root=Path(output_dir),
            )

            written_detailed = json.loads(detailed_path.read_text(encoding="utf-8"))
            self.assertEqual(
                written_detailed["generatedAt"],
                updated_detailed["generatedAt"],
            )
            self.assertEqual(written_detailed["stages"], changed_detailed["stages"])


if __name__ == "__main__":
    unittest.main()
