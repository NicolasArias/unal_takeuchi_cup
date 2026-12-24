from __future__ import annotations

import json
from datetime import datetime, timedelta
from unittest.mock import patch

from atcoder_upsolving import ContestInfo
from generate_standings import build_standings, load_data
from utils.standings_config import find_latest_stage
from utils.standings_results import _calculate_upsolving_bonus
from tests.standings_test_support import (
    CONTEST, CONTEST_END, CONTEST_START, PARTICIPANTS, UTC, FakeAtCoderClient,
    StandingsTestCase,
)


class TestGenerateStandings(StandingsTestCase):
    def test_find_latest_stage_uses_year_and_season_order(self):
        for folder_name in ("2025_III", "2026_I", "2026_II", "2026_III"):
            season_folder = self.data_path.parent / folder_name
            season_folder.mkdir()
            (season_folder / "data.json").write_text("{}", encoding="utf-8")

        invalid_folder = self.data_path.parent / "2027_IV"
        invalid_folder.mkdir()
        (invalid_folder / "data.json").write_text("{}", encoding="utf-8")
        incomplete_folder = self.data_path.parent / "2027_I"
        incomplete_folder.mkdir()

        with patch("utils.standings_config.SCRIPT_DIR", self.data_path.parent):
            self.assertEqual(find_latest_stage(), "2026_III")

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
