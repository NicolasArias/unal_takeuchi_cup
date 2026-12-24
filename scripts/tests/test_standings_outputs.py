from __future__ import annotations

import json
import os
import tempfile
from datetime import timedelta
from pathlib import Path

from generate_standings import build_standings, write_standings_outputs
from tests.standings_test_support import CONTEST_START, FakeAtCoderClient, StandingsTestCase


class TestStandingsOutputs(StandingsTestCase):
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
