from __future__ import annotations

from typing import Any

import requests

from .atcoder_constants import (
    ATCODER_REQUEST_INTERVAL,
    KENKOO_REQUEST_INTERVAL,
    load_cookie,
)
from .atcoder_http import RateLimiter
from .atcoder_contests import AtCoderContestMixin
from .atcoder_standings import AtCoderStandingsMixin
from .atcoder_models import AcceptedSubmission, ContestInfo, ProblemInfo


class AtCoderClient(AtCoderContestMixin, AtCoderStandingsMixin):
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
