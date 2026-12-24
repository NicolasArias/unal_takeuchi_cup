from __future__ import annotations

from contextlib import redirect_stderr
from datetime import datetime, timedelta, timezone
from io import StringIO
import os
from pathlib import Path
from unittest.mock import patch

import requests
from bs4 import BeautifulSoup

import utils.atcoder_constants as atcoder_constants
from atcoder_upsolving import (
    AcceptedSubmission, AtCoderClient, ContestInfo, ContestProblem,
    load_cookie, parse_submission_row, parse_timestamp,
)
from tests.standings_test_support import CONTEST_END, CONTEST_START, UTC, StandingsTestCase


class TestAtcoderUpsolving(StandingsTestCase):
    def test_cookie_loader_prefers_environment_then_reads_env_file(self):
        env_path = Path(self.temp_dir.name) / ".env"
        env_path.write_text(
            'OTHER=value\nATCODER_COOKIE="from-file"\n',
            encoding="utf-8",
        )

        with patch.object(atcoder_constants, "ENV_PATH", env_path):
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
