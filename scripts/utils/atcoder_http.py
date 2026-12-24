from __future__ import annotations

import sys
import time
from typing import Any

import requests

from .atcoder_constants import (
    KENKOO_URL,
    MAX_RETRIES,
    REQUEST_TIMEOUT,
)
from .atcoder_state import AtCoderClientState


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


class AtCoderHttpMixin(AtCoderClientState):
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
