"""AtCoder data client and accepted-submission utilities for standings generation."""

from __future__ import annotations

import os
import re
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import requests
from bs4 import BeautifulSoup


SCRIPT_DIR = Path(__file__).resolve().parent
ENV_PATH = SCRIPT_DIR / ".env"
ATCODER_BASE_URL = "https://atcoder.jp"
KENKOO_URL = "https://kenkoooo.com/atcoder"
JST = timezone(timedelta(hours=9))
ATCODER_REQUEST_INTERVAL = 1.0
KENKOO_REQUEST_INTERVAL = 1.2
REQUEST_TIMEOUT = 60
MAX_RETRIES = 3
ATCODER_PAGE_SIZE = 50


@dataclass(frozen=True)
class ContestProblem:
    problem_id: str
    index: str


@dataclass(frozen=True)
class ContestInfo:
    contest_id: str
    name: str
    start: datetime | None
    end: datetime | None
    url: str
    problems: tuple[ContestProblem, ...]


@dataclass(frozen=True)
class ProblemInfo:
    problem_id: str
    index: str
    name: str
    score: int


@dataclass(frozen=True)
class AcceptedSubmission:
    submission_id: int
    username: str
    problem_id: str
    epoch_second: int


def load_cookie() -> str | None:
    cookie = os.getenv("ATCODER_COOKIE")
    if cookie:
        return cookie

    if not ENV_PATH.is_file():
        return None

    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue

        name, separator, value = line.partition("=")
        if separator and name.strip() == "ATCODER_COOKIE":
            cookie = value.strip().strip('"').strip("'")
            return cookie or None

    return None


def parse_timestamp(value: str) -> int:
    normalized = value.strip().replace("Z", "+00:00")
    try:
        timestamp = datetime.fromisoformat(normalized)
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=JST)
        return int(timestamp.timestamp())
    except ValueError:
        match = re.search(
            r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:[+-]\d{4})?",
            value,
        )
        if not match:
            raise ValueError(f"Invalid AtCoder submission timestamp: {value}")

        raw = match.group()
        if re.search(r"[+-]\d{4}$", raw):
            timestamp = datetime.strptime(raw, "%Y-%m-%d %H:%M:%S%z")
        else:
            timestamp = datetime.strptime(
                raw, "%Y-%m-%d %H:%M:%S"
            ).replace(tzinfo=JST)
        return int(timestamp.timestamp())


def parse_submission_row(row: Any) -> AcceptedSubmission | None:
    cells = row.find_all("td")
    if not cells:
        return None

    task_link = row.find("a", href=re.compile(r"/tasks/"))
    user_link = row.find("a", href=re.compile(r"/users/"))
    submission_link = row.find("a", href=re.compile(r"/submissions/"))
    if not task_link or not user_link or not submission_link:
        return None

    task_match = re.search(r"/tasks/([^/?#]+)", task_link["href"])
    submission_match = re.search(
        r"/submissions/(\d+)", submission_link["href"]
    )
    if not task_match or not submission_match:
        return None

    if not any(cell.get_text(" ", strip=True).upper() == "AC" for cell in cells):
        return None

    time_element = cells[0].find("time")
    timestamp = (
        time_element.get("datetime")
        if time_element and time_element.get("datetime")
        else cells[0].get_text(" ", strip=True)
    )

    return AcceptedSubmission(
        submission_id=int(submission_match.group(1)),
        username=user_link.get_text(strip=True),
        problem_id=task_match.group(1),
        epoch_second=parse_timestamp(timestamp),
    )


def has_next_page(soup: BeautifulSoup, current_page: int, row_count: int) -> bool:
    for link in soup.find_all("a", href=True):
        text = link.get_text(" ", strip=True).lower()
        relation = link.get("rel", [])
        if isinstance(relation, str):
            relation = relation.split()

        parent = link.find_parent("li")
        if parent and "disabled" in parent.get("class", []):
            continue

        in_pagination = (
            link.find_parent(
                class_=lambda value: value and "pagination" in value
            )
            is not None
        )
        query = parse_qs(urlparse(link["href"]).query)
        has_following_page = any(
            value.isdigit() and int(value) > current_page
            for value in query.get("page", [])
        )
        is_next_link = (
            "next" in [item.lower() for item in relation]
            or text.startswith("next")
            or text in ("次へ", "次")
        )

        if is_next_link and (in_pagination or "next" in relation):
            return True
        if in_pagination and has_following_page:
            return True

    return row_count >= ATCODER_PAGE_SIZE


class RateLimiter:
    def __init__(self, interval: float) -> None:
        self.interval = interval
        self.last_request: float | None = None

    def wait(self) -> None:
        if self.last_request is not None:
            elapsed = time.monotonic() - self.last_request
            if elapsed < self.interval:
                time.sleep(self.interval - elapsed)
        self.last_request = time.monotonic()


class AtCoderClient:
    def __init__(self, cookie: str | None = None) -> None:
        self.cookie = cookie if cookie is not None else load_cookie()
        self.atcoder_session = requests.Session()
        self.atcoder_session.headers.update({"User-Agent": "Mozilla/5.0"})
        if self.cookie:
            self.atcoder_session.cookies.set(
                "REVEL_SESSION",
                self.cookie,
                domain="atcoder.jp",
                path="/",
            )

        self.kenkoo_session = requests.Session()
        self.kenkoo_session.headers.update(
            {"User-Agent": "AtCoderUpsolvingTracker/1.0"}
        )
        self.atcoder_limiter = RateLimiter(ATCODER_REQUEST_INTERVAL)
        self.kenkoo_limiter = RateLimiter(KENKOO_REQUEST_INTERVAL)
        self.resource_cache: dict[str, list[dict[str, Any]] | None] = {
            "contests": None,
            "contest_problems": None,
        }
        self.contest_cache: dict[str, ContestInfo] = {}
        self.problem_cache: dict[tuple[str, str], ProblemInfo] = {}
        self.submission_cache: dict[
            tuple[str, str], list[AcceptedSubmission]
        ] = {}

    def _request_get(
        self,
        session: requests.Session,
        url: str,
        *,
        params: dict[str, Any] | None = None,
        limiter: RateLimiter,
    ) -> requests.Response:
        for attempt in range(MAX_RETRIES):
            limiter.wait()
            try:
                response = session.get(
                    url,
                    params=params,
                    timeout=REQUEST_TIMEOUT,
                )
            except requests.RequestException:
                if attempt + 1 == MAX_RETRIES:
                    raise
                time.sleep(2**attempt)
                continue

            if response.status_code == 429 or response.status_code >= 500:
                if attempt + 1 == MAX_RETRIES:
                    response.raise_for_status()
                print(
                    f"HTTP {response.status_code}; retrying in {2**attempt}s.",
                    file=sys.stderr,
                )
                time.sleep(2**attempt)
                continue

            response.raise_for_status()
            return response

        raise RuntimeError(f"Could not retrieve {url}")

    def _get_json(
        self,
        session: requests.Session,
        url: str,
        limiter: RateLimiter,
    ) -> Any:
        response = self._request_get(session, url, limiter=limiter)
        return response.json()

    def _load_resources(self) -> None:
        if self.resource_cache["contests"] is None:
            contests = self._get_json(
                self.kenkoo_session,
                f"{KENKOO_URL}/resources/contests.json",
                self.kenkoo_limiter,
            )
            if not isinstance(contests, list) or not all(
                isinstance(item, dict) for item in contests
            ):
                raise ValueError("Unexpected AtCoder Problems contest metadata.")
            self.resource_cache["contests"] = contests

        if self.resource_cache["contest_problems"] is None:
            contest_problems = self._get_json(
                self.kenkoo_session,
                f"{KENKOO_URL}/resources/contest-problem.json",
                self.kenkoo_limiter,
            )
            if not isinstance(contest_problems, list) or not all(
                isinstance(item, dict) for item in contest_problems
            ):
                raise ValueError("Unexpected AtCoder Problems task metadata.")
            self.resource_cache["contest_problems"] = contest_problems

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

    def fetch_contest_results(self, contest_id: str) -> list[dict[str, Any]]:
        url = f"{ATCODER_BASE_URL}/contests/{contest_id}/results/json"
        try:
            results = self._get_json(
                self.atcoder_session,
                url,
                self.atcoder_limiter,
            )
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 404:
                return []
            raise

        if not isinstance(results, list) or not all(
            isinstance(item, dict) for item in results
        ):
            raise ValueError(f"Unexpected official results for {contest_id}")
        return results

    def fetch_provisional_standings(
        self, contest_id: str
    ) -> list[dict[str, Any]]:
        if not self.cookie:
            raise RuntimeError(
                "ATCODER_COOKIE is required to fetch provisional standings."
            )

        url = f"{ATCODER_BASE_URL}/contests/{contest_id}/standings/json"
        data = self._get_json(self.atcoder_session, url, self.atcoder_limiter)
        if not isinstance(data, dict) or not isinstance(
            data.get("StandingsData"), list
        ):
            raise ValueError(f"Unexpected provisional standings for {contest_id}")
        if not all(isinstance(item, dict) for item in data["StandingsData"]):
            raise ValueError(f"Invalid standings rows for {contest_id}")
        return data["StandingsData"]

    def fetch_accepted_submissions(
        self, username: str, contest_id: str
    ) -> list[AcceptedSubmission]:
        cache_key = (username.casefold(), contest_id.casefold())
        if cache_key in self.submission_cache:
            return self.submission_cache[cache_key]

        url = f"{ATCODER_BASE_URL}/contests/{contest_id}/submissions"
        submissions: list[AcceptedSubmission] = []
        page = 1

        while True:
            params: dict[str, str | int] = {
                "f.User": username,
                "f.Status": "AC",
                "orderBy": "created",
                "desc": "true",
            }
            if page > 1:
                params["page"] = page

            response = self._request_get(
                self.atcoder_session,
                url,
                params=params,
                limiter=self.atcoder_limiter,
            )
            if "/login" in response.url:
                raise RuntimeError(
                    f"AtCoder redirected to login while fetching {username}'s "
                    "submissions; verify ATCODER_COOKIE."
                )

            soup = BeautifulSoup(response.text, "html.parser")
            bodies = soup.find_all("tbody")
            if not bodies:
                break

            rows = bodies[0].find_all("tr")
            if not rows:
                break

            for row in rows:
                submission = parse_submission_row(row)
                if (
                    submission
                    and submission.username.casefold() == username.casefold()
                ):
                    submissions.append(submission)

            if not has_next_page(soup, page, len(rows)):
                break
            page += 1

        self.submission_cache[cache_key] = submissions
        return submissions
