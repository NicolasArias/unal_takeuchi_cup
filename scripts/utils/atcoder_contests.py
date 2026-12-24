from __future__ import annotations

import re
import sys
from datetime import datetime, timezone
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup

from .atcoder_constants import ATCODER_BASE_URL
from .atcoder_models import ContestInfo, ContestProblem, ProblemInfo
from .atcoder_parsing import parse_timestamp
from .atcoder_http import AtCoderHttpMixin


class AtCoderContestMixin(AtCoderHttpMixin):
    def get_contest(self, contest_id: str) -> ContestInfo:
        if contest_id in self.contest_cache:
            return self.contest_cache[contest_id]

        self._load_resources()
        contests = self.resource_cache["contests"] or []
        contest = next(
            (item for item in contests if item.get("id") == contest_id),
            None,
        )
        all_problems = self.resource_cache["contest_problems"] or []
        problems = tuple(
            sorted(
                (
                    ContestProblem(
                        problem_id=item["problem_id"],
                        index=item["problem_index"],
                    )
                    for item in all_problems
                    if item.get("contest_id") == contest_id
                    and isinstance(item.get("problem_id"), str)
                    and isinstance(item.get("problem_index"), str)
                ),
                key=lambda problem: problem.index,
            )
        )

        contest_title = contest.get("title") if contest is not None else None
        start_epoch = (
            contest.get("start_epoch_second") if contest is not None else None
        )
        duration = contest.get("duration_second") if contest is not None else None
        official_title = None
        official_start = None
        official_end = None
        if (
            not isinstance(contest_title, str)
            or not contest_title.strip()
            or not isinstance(start_epoch, int)
            or not isinstance(duration, int)
        ):
            official_metadata = self._fetch_contest_page(contest_id)
            if official_metadata is not None:
                official_title, official_start, official_end = official_metadata

        name = (
            contest_title.strip()
            if isinstance(contest_title, str) and contest_title.strip()
            else official_title or contest_id
        )
        start = (
            datetime.fromtimestamp(start_epoch, timezone.utc)
            if isinstance(start_epoch, int) and isinstance(duration, int)
            else official_start
        )
        end = (
            datetime.fromtimestamp(start_epoch + duration, timezone.utc)
            if isinstance(start_epoch, int) and isinstance(duration, int)
            else official_end
        )

        if start is None or end is None:
            if contest is not None:
                raise ValueError(f"Invalid contest dates for {contest_id}")
            print(
                f"AtCoder has not published metadata for {contest_id}; "
                "keeping it as an unannounced stage.",
                file=sys.stderr,
            )

        info = ContestInfo(
            contest_id=contest_id,
            name=name,
            start=start,
            end=end,
            url=f"{ATCODER_BASE_URL}/contests/{contest_id}",
            problems=problems,
        )
        self.contest_cache[contest_id] = info
        return info

    def _fetch_contest_page(
        self, contest_id: str
    ) -> tuple[str | None, datetime | None, datetime | None] | None:
        url = f"{ATCODER_BASE_URL}/contests/{contest_id}"
        try:
            response = self._request_get(
                self.atcoder_session,
                url,
                limiter=self.atcoder_limiter,
            )
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 404:
                return None
            raise

        soup = BeautifulSoup(response.text, "html.parser")
        title_element = soup.select_one("a.contest-title") or soup.select_one(
            "#main-container h1"
        )
        title = (
            title_element.get_text(" ", strip=True)
            if title_element is not None
            else None
        )
        time_elements = soup.select(
            "small.contest-duration time.fixtime-full"
        )
        if len(time_elements) < 2:
            return title, None, None

        start = datetime.fromtimestamp(
            parse_timestamp(time_elements[0].get_text(strip=True)),
            timezone.utc,
        )
        end = datetime.fromtimestamp(
            parse_timestamp(time_elements[1].get_text(strip=True)),
            timezone.utc,
        )
        return title, start, end

    def get_problems(self, contest: ContestInfo) -> tuple[ContestProblem, ...]:
        if contest.problems:
            return contest.problems
        if contest.start is None or datetime.now(timezone.utc) < contest.start:
            return ()

        url = f"{ATCODER_BASE_URL}/contests/{contest.contest_id}/tasks"
        response = self._request_get(
            self.atcoder_session,
            url,
            limiter=self.atcoder_limiter,
        )
        soup = BeautifulSoup(response.text, "html.parser")
        task_prefix = f"/contests/{contest.contest_id}/tasks/"
        problems = []
        seen_ids = set()
        for link in soup.find_all("a", href=True):
            task_path = urlparse(link["href"]).path
            if not task_path.startswith(task_prefix):
                continue
            problem_id = task_path[len(task_prefix):]
            if not problem_id or "/" in problem_id or problem_id in seen_ids:
                continue

            title = link.get_text(" ", strip=True)
            index = title.partition(" - ")[0].strip()
            if not index or index.lower().startswith("abc"):
                index = problem_id.rsplit("_", 1)[-1].upper()
            problems.append(ContestProblem(problem_id, index))
            seen_ids.add(problem_id)

        if not problems:
            raise ValueError(f"No problems found in AtCoder task list: {contest.contest_id}")

        return tuple(problems)

    def get_problem(self, contest: ContestInfo, problem: ContestProblem) -> ProblemInfo:
        cache_key = (contest.contest_id, problem.problem_id)
        if cache_key in self.problem_cache:
            return self.problem_cache[cache_key]

        url = (
            f"{ATCODER_BASE_URL}/contests/{contest.contest_id}"
            f"/tasks/{problem.problem_id}"
        )
        response = self._request_get(
            self.atcoder_session,
            url,
            params={"lang": "en"},
            limiter=self.atcoder_limiter,
        )
        soup = BeautifulSoup(response.text, "html.parser")
        title = soup.title.get_text(" ", strip=True) if soup.title else ""
        _, separator, name = title.partition(" - ")
        if not separator or not name.strip():
            raise ValueError(f"Could not read the problem name for {problem.problem_id}")

        statement = soup.select_one("#task-statement .lang-en")
        if statement is None:
            raise ValueError(f"Could not read the English statement for {problem.problem_id}")

        score = None
        for paragraph in statement.find_all("p"):
            match = re.search(
                r"\bScore\s*:\s*([\d,]+)\s*points\b",
                paragraph.get_text(" ", strip=True),
                re.IGNORECASE,
            )
            if match:
                score = int(match.group(1).replace(",", ""))
                break
        if score is None:
            raise ValueError(f"Could not read the AtCoder score for {problem.problem_id}")

        info = ProblemInfo(
            problem_id=problem.problem_id,
            index=problem.index,
            name=name.strip(),
            score=score,
        )
        self.problem_cache[cache_key] = info
        return info
