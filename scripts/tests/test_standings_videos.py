from __future__ import annotations

import json
from datetime import datetime

from atcoder_upsolving import AcceptedSubmission
from generate_standings import build_standings
from tests.standings_test_support import (
    CONTEST_END, CONTEST_START, UTC,
    FakeAtCoderClient, StandingsTestCase,
)


class TestStandingsVideos(StandingsTestCase):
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
