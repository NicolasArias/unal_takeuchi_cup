from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .standings_config import PROJECT_ROOT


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
