
import json
import os
import re
import time

from pathlib import Path
from datetime import datetime, timezone, timedelta
from urllib.parse import urlparse, parse_qs

import requests
from bs4 import BeautifulSoup


# ============================================================
# Configuration
# ============================================================

USERNAMES = [
    "tklmkn",
    # "user2",
    # "user3",
]

CONTEST_IDS = [
    "abc488",
    # "abc487",
    # "abc486",
]

BASE_URL = "https://atcoder.jp"
KENKOO_URL = "https://kenkoooo.com/atcoder"

JST = timezone(timedelta(hours=9))
BOGOTA = timezone(timedelta(hours=-5))

# Be polite to AtCoder.
ATCODER_REQUEST_INTERVAL = 1.0

# AtCoder Problems recommends more than one second
# between API requests.
KENKOO_REQUEST_INTERVAL = 1.2

REQUEST_TIMEOUT = 60
MAX_RETRIES = 3

# AtCoder's submissions table normally displays 50 rows.
# This is a fallback in case pagination links cannot be detected.
ATCODER_PAGE_SIZE = 50

PRINT_PROBLEM_DETAILS = True


# ============================================================
# Authentication
# ============================================================

def load_cookie():

    cookie = os.getenv("ATCODER_COOKIE")

    if cookie:
        return cookie

    env_path = Path(__file__).resolve().parent / ".env"

    if not env_path.is_file():
        return None

    for line in env_path.read_text(
        encoding="utf-8"
    ).splitlines():

        line = line.strip()

        if not line or line.startswith("#"):
            continue

        name, separator, value = line.partition("=")

        if separator and name.strip() == "ATCODER_COOKIE":

            cookie = value.strip().strip('"').strip("'")

            return cookie or None

    return None


COOKIE = load_cookie()

if not COOKIE:
    raise RuntimeError(
        "Set ATCODER_COOKIE in the environment or scripts/.env."
    )


# ============================================================
# HTTP sessions
# ============================================================

atcoder_session = requests.Session()

atcoder_session.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                  "AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
})

atcoder_session.cookies.set(
    "REVEL_SESSION",
    COOKIE,
    domain="atcoder.jp",
    path="/"
)


kenkoo_session = requests.Session()

kenkoo_session.headers.update({
    "User-Agent": "AtCoderUpsolvingTracker/1.0"
})


# ============================================================
# Global request rate limiter
# ============================================================

class RateLimiter:

    def __init__(self, interval):
        self.interval = interval
        self.last_request = None

    def wait(self):

        if self.last_request is not None:

            elapsed = time.monotonic() - self.last_request

            if elapsed < self.interval:
                time.sleep(self.interval - elapsed)

        self.last_request = time.monotonic()


atcoder_limiter = RateLimiter(
    ATCODER_REQUEST_INTERVAL
)

kenkoo_limiter = RateLimiter(
    KENKOO_REQUEST_INTERVAL
)


# ============================================================
# In-memory caches
# ============================================================

# Downloaded only once during execution.
RESOURCE_CACHE = {
    "contests": None,
    "contest_problems": None,
}

# contest_id -> contest information
CONTEST_CACHE = {}

# (username, contest_id) -> accepted submissions
SUBMISSION_CACHE = {}

# Final results, accessible throughout the execution.
RESULTS = {}


# ============================================================
# HTTP helpers
# ============================================================

def request_get(session, url, params=None, limiter=None):

    for attempt in range(MAX_RETRIES):

        if limiter:
            limiter.wait()

        try:

            response = session.get(
                url,
                params=params,
                timeout=REQUEST_TIMEOUT
            )

            if response.status_code == 429 or response.status_code >= 500:

                if attempt + 1 == MAX_RETRIES:
                    response.raise_for_status()

                delay = 2 ** attempt

                print(
                    f"HTTP {response.status_code}. "
                    f"Retrying in {delay}s..."
                )

                time.sleep(delay)
                continue

            response.raise_for_status()

            return response

        except requests.RequestException:

            if attempt + 1 == MAX_RETRIES:
                raise

            delay = 2 ** attempt

            print(f"Request failed. Retrying in {delay}s...")

            time.sleep(delay)

    raise RuntimeError(f"Could not retrieve {url}")


def get_json(url):

    response = request_get(
        kenkoo_session,
        url,
        limiter=kenkoo_limiter
    )

    return response.json()


# ============================================================
# Contest metadata
# ============================================================

def load_resources():

    if RESOURCE_CACHE["contests"] is None:

        print("Downloading contest metadata...")

        RESOURCE_CACHE["contests"] = get_json(
            f"{KENKOO_URL}/resources/contests.json"
        )

    if RESOURCE_CACHE["contest_problems"] is None:

        print("Downloading contest problem metadata...")

        RESOURCE_CACHE["contest_problems"] = get_json(
            f"{KENKOO_URL}/resources/contest-problem.json"
        )


def get_contest_data(contest_id):

    # Return cached information when available.
    if contest_id in CONTEST_CACHE:
        return CONTEST_CACHE[contest_id]

    load_resources()

    contest = next(
        (
            c for c in RESOURCE_CACHE["contests"]
            if c["id"] == contest_id
        ),
        None
    )

    if contest is None:
        raise ValueError(f"Contest not found: {contest_id}")

    contest_end = (
        contest["start_epoch_second"]
        + contest["duration_second"]
    )

    problems = [
        p for p in RESOURCE_CACHE["contest_problems"]
        if p["contest_id"] == contest_id
    ]

    problems.sort(
        key=lambda p: p["problem_index"]
    )

    if not problems:
        raise ValueError(
            f"No problems found for contest {contest_id}"
        )

    contest_data = {
        "contest_id": contest_id,
        "start": contest["start_epoch_second"],
        "end": contest_end,
        "problems": problems,
        "problem_map": {
            p["problem_id"]: p["problem_index"]
            for p in problems
        }
    }

    CONTEST_CACHE[contest_id] = contest_data

    return contest_data


# ============================================================
# Submission parsing
# ============================================================

def parse_timestamp(value):

    value = value.strip()

    # Accept ISO timestamps when available.
    normalized = value.replace("Z", "+00:00")

    try:

        dt = datetime.fromisoformat(normalized)

        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=JST)

        return int(dt.timestamp())

    except ValueError:
        pass

    # Fallback for AtCoder's displayed timestamp.
    match = re.search(
        r"\d{4}-\d{2}-\d{2} "
        r"\d{2}:\d{2}:\d{2}(?:[+-]\d{4})?",
        value
    )

    if not match:
        raise ValueError(f"Invalid timestamp: {value}")

    raw = match.group()

    if re.search(r"[+-]\d{4}$", raw):

        dt = datetime.strptime(
            raw,
            "%Y-%m-%d %H:%M:%S%z"
        )

    else:

        dt = datetime.strptime(
            raw,
            "%Y-%m-%d %H:%M:%S"
        ).replace(tzinfo=JST)

    return int(dt.timestamp())


def parse_submission_row(row):

    tds = row.find_all("td")

    if not tds:
        return None

    # Problem ID
    task_link = row.find(
        "a",
        href=re.compile(r"/tasks/")
    )

    if not task_link:
        return None

    problem_match = re.search(
        r"/tasks/([^/?#]+)",
        task_link["href"]
    )

    if not problem_match:
        return None

    problem_id = problem_match.group(1)

    # Username
    user_link = row.find(
        "a",
        href=re.compile(r"/users/")
    )

    if not user_link:
        return None

    username = user_link.get_text(strip=True)

    # Timestamp
    time_element = tds[0].find("time")

    timestamp_value = (
        time_element.get("datetime")
        if time_element and time_element.get("datetime")
        else tds[0].get_text(" ", strip=True)
    )

    timestamp = parse_timestamp(timestamp_value)

    # Status
    status_found = any(
        td.get_text(" ", strip=True).upper() == "AC"
        for td in tds
    )

    if not status_found:
        return None

    # Submission ID
    submission_link = row.find(
        "a",
        href=re.compile(r"/submissions/")
    )

    if not submission_link:
        return None

    submission_match = re.search(
        r"/submissions/(\d+)",
        submission_link["href"]
    )

    if not submission_match:
        return None

    submission_id = int(submission_match.group(1))

    return {
        "id": submission_id,
        "username": username,
        "problem_id": problem_id,
        "epoch_second": timestamp,
        "result": "AC",
    }


# ============================================================
# Pagination
# ============================================================

def has_next_page(soup, current_page, row_count):

    # Look for an explicit Next link or a link to the
    # following page inside the pagination component.

    for link in soup.find_all("a", href=True):

        text = link.get_text(" ", strip=True).lower()

        rel = link.get("rel", [])

        if isinstance(rel, str):
            rel = rel.split()

        classes = []

        parent = link.find_parent("li")

        if parent:
            classes = parent.get("class", [])

        if "disabled" in classes:
            continue

        is_inside_pagination = (
            link.find_parent(
                class_=lambda value: (
                    value and "pagination" in value
                )
            )
            is not None
        )

        parsed = urlparse(link["href"])
        query = parse_qs(parsed.query)

        page_values = query.get("page", [])

        has_following_page = False

        for value in page_values:

            try:
                if int(value) > current_page:
                    has_following_page = True
                    break
            except ValueError:
                continue

        is_next_link = (
            "next" in [r.lower() for r in rel]
            or text.startswith("next")
            or text in ("次へ", "次")
        )

        if is_next_link and (
            is_inside_pagination or "next" in rel
        ):
            return True

        if is_inside_pagination and has_following_page:
            return True

    # Fallback: if a full page was returned, try the next page.
    return row_count >= ATCODER_PAGE_SIZE


# ============================================================
# Fetch accepted submissions
# ============================================================

def fetch_accepted_submissions(username, contest_id):

    cache_key = (
        username.lower(),
        contest_id.lower()
    )

    # Reuse previously collected submissions.
    if cache_key in SUBMISSION_CACHE:
        return SUBMISSION_CACHE[cache_key]

    url = f"{BASE_URL}/contests/{contest_id}/submissions"

    page = 1
    submissions = []

    while True:

        params = {
            "f.User": username,
            "f.Status": "AC",
            "orderBy": "created",
            "desc": "true",
        }

        if page > 1:
            params["page"] = page

        response = request_get(
            atcoder_session,
            url,
            params=params,
            limiter=atcoder_limiter
        )

        if "/login" in response.url:
            raise RuntimeError(
                "AtCoder redirected to login. "
                "Check your REVEL_SESSION cookie."
            )

        soup = BeautifulSoup(
            response.text,
            "html.parser"
        )

        tbodies = soup.find_all("tbody")

        if not tbodies:

            # Missing table on the first page is an error.
            if page == 1:

                title = (
                    soup.title.get_text(strip=True)
                    if soup.title else "Unknown page"
                )

                raise RuntimeError(
                    f"No submission table found for "
                    f"{username} / {contest_id}.\n"
                    f"Page title: {title}"
                )

            # Missing table on subsequent pages means stop.
            print(f"    No more pages for {username}.")
            break

        rows = tbodies[0].find_all("tr")

        if not rows:
            break

        page_count = 0

        for row in rows:

            submission = parse_submission_row(row)

            if not submission:
                continue

            # Validate the requested username.
            if submission["username"].lower() != username.lower():
                continue

            # Validate contest problem IDs.
            submissions.append(submission)

            page_count += 1

        print(
            f"    Page {page}: "
            f"{page_count} accepted submissions"
        )

        # Don't make an unnecessary request for another page.
        if not has_next_page(soup, page, len(rows)):
            break

        page += 1

    # Cache the complete result, including empty results.
    SUBMISSION_CACHE[cache_key] = submissions

    return submissions


# ============================================================
# Classify submissions
# ============================================================

def classify_problems(contest_data, submissions):

    contest_end = contest_data["end"]
    problem_map = contest_data["problem_map"]

    grouped = {}

    for submission in submissions:

        problem_id = submission["problem_id"]

        if problem_id not in problem_map:
            continue

        grouped.setdefault(
            problem_id, []
        ).append(submission)

    results = []

    for problem in contest_data["problems"]:

        problem_id = problem["problem_id"]
        problem_index = problem["problem_index"]

        records = grouped.get(problem_id, [])

        solved_by_end = any(
            s["epoch_second"] <= contest_end
            for s in records
        )

        after = [
            s for s in records
            if s["epoch_second"] > contest_end
        ]

        first_after = (
            min(
                after,
                key=lambda s: s["epoch_second"]
            )
            if after else None
        )

        upsolved = (
            first_after is not None
            and not solved_by_end
        )

        if upsolved:
            status = "UPSOLVED"

        elif first_after:
            status = "AC AFTER CONTEST (already solved)"

        elif solved_by_end:
            status = "SOLVED BY CONTEST END"

        else:
            status = "NOT ACCEPTED"

        results.append({
            "problem_id": problem_id,
            "problem_index": problem_index,
            "solved_by_contest_end": solved_by_end,
            "accepted_after_contest": first_after is not None,
            "upsolved": upsolved,
            "status": status,
            "submission_id": (
                first_after["id"]
                if first_after else None
            ),
            "accepted_timestamp": (
                first_after["epoch_second"]
                if first_after else None
            ),
        })

    return results


# ============================================================
# Main execution
# ============================================================

def unique_preserving_order(values):

    seen = set()
    result = []

    for value in values:

        normalized = value.strip()

        if not normalized:
            continue

        key = normalized.lower()

        if key not in seen:
            seen.add(key)
            result.append(normalized)

    return result


def main():

    usernames = unique_preserving_order(USERNAMES)
    contest_ids = unique_preserving_order(CONTEST_IDS)

    if not usernames:
        raise ValueError("USERNAMES cannot be empty.")

    if not contest_ids:
        raise ValueError("CONTEST_IDS cannot be empty.")

    print("=" * 70)
    print("ATCODER UPSOLVING TRACKER")
    print("=" * 70)

    print(f"Participants: {len(usernames)}")
    print(f"Contests: {len(contest_ids)}")
    print(f"User-contest queries: {len(usernames) * len(contest_ids)}")

    print("\nLoading contest metadata...\n")

    # Load both resource datasets only once.
    load_resources()

    # Download each contest's information only once.
    for contest_id in contest_ids:
        get_contest_data(contest_id)

    all_results = {}

    total_upsolved = 0

    for contest_id in contest_ids:

        contest_data = CONTEST_CACHE[contest_id]

        contest_end = datetime.fromtimestamp(
            contest_data["end"],
            timezone.utc
        ).astimezone(BOGOTA)

        print("\n" + "=" * 70)
        print(f"CONTEST: {contest_id}")
        print(f"End: {contest_end}")
        print("=" * 70)

        for username in usernames:

            print(f"\n[{username}]")

            # Fetch or reuse submissions.
            submissions = fetch_accepted_submissions(
                username,
                contest_id
            )

            # Classify all contest problems.
            problem_results = classify_problems(
                contest_data,
                submissions
            )

            upsolved = [
                p for p in problem_results
                if p["upsolved"]
            ]

            total_upsolved += len(upsolved)

            # Preserve everything in memory.
            all_results.setdefault(
                username, {}
            )[contest_id] = {
                "contest_end": contest_data["end"],
                "problems": problem_results,
                "upsolved_problem_ids": [
                    p["problem_id"] for p in upsolved
                ],
                "upsolved_problem_indexes": [
                    p["problem_index"] for p in upsolved
                ],
                "upsolved_count": len(upsolved),
                "accepted_submissions_count": len(submissions),
            }

            if PRINT_PROBLEM_DETAILS:

                for problem in problem_results:

                    print(
                        f"    {problem['problem_index']}: "
                        f"{problem['status']}"
                    )

            upsolved_labels = [
                p["problem_index"] for p in upsolved
            ]

            print(
                f"    UPSOLVED: "
                f"{', '.join(upsolved_labels) if upsolved_labels else '-'}"
            )

    print("\n" + "=" * 70)
    print("FINAL SUMMARY")
    print("=" * 70)

    for contest_id in contest_ids:

        print(f"\n{contest_id}:")

        for username in usernames:

            data = all_results[username][contest_id]

            problems = data["upsolved_problem_indexes"]

            print(
                f"  {username}: "
                f"{', '.join(problems) if problems else '-'} "
                f"({data['upsolved_count']} upsolved)"
            )

    print("\n" + "=" * 70)
    print(f"Total participants: {len(usernames)}")
    print(f"Total contests: {len(contest_ids)}")
    print(f"Total upsolved problems: {total_upsolved}")
    print("=" * 70)

    return all_results


# ============================================================
# Execute
# ============================================================

if __name__ == "__main__":

    RESULTS = main()

    # RESULTS, CONTEST_CACHE and SUBMISSION_CACHE remain
    # available in memory for further processing.
