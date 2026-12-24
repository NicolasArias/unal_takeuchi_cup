from __future__ import annotations

import re
from datetime import datetime
from typing import Any
from urllib.parse import parse_qs, urlparse

from bs4 import BeautifulSoup

from .atcoder_constants import ATCODER_PAGE_SIZE, JST
from .atcoder_models import AcceptedSubmission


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
