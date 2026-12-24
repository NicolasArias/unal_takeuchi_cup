from __future__ import annotations

import json
from datetime import datetime, timedelta

from atcoder_upsolving import AcceptedSubmission
from generate_standings import build_standings
from tests.standings_test_support import (
    CONTEST_END, CONTEST_START, FakeAtCoderClient, UTC,
    StandingsTestCase,
)


class TestStandingsResults(StandingsTestCase):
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
