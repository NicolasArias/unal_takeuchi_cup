from __future__ import annotations

from datetime import datetime, timedelta

from atcoder_upsolving import AcceptedSubmission, ContestInfo
from generate_standings import build_standings
from tests.standings_test_support import (
    CONTEST_END, CONTEST_START, FakeAtCoderClient, UTC, StandingsTestCase,
)


class TestStandingsStatus(StandingsTestCase):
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
