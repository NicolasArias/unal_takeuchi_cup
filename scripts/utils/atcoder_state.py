from __future__ import annotations

from typing import Any

import requests

from .atcoder_models import AcceptedSubmission, ContestInfo, ProblemInfo


class AtCoderClientState:
    cookie: str | None
    atcoder_session: requests.Session
    kenkoo_session: requests.Session
    atcoder_limiter: Any
    kenkoo_limiter: Any
    resource_cache: dict[str, list[dict[str, Any]] | None]
    contest_cache: dict[str, ContestInfo]
    problem_cache: dict[tuple[str, str], ProblemInfo]
    submission_cache: dict[tuple[str, str], list[AcceptedSubmission]]
